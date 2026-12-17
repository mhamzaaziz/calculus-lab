import os
import signal
import sys
import threading
from multiprocessing import get_all_start_methods, get_context, set_forkserver_preload
from threading import BoundedSemaphore
from typing import Literal
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from engine import compute, verify  # noqa: E402

IS_SERVERLESS = bool(os.environ.get("VERCEL") or os.environ.get("AWS_LAMBDA_FUNCTION_NAME"))

app = FastAPI(title="Calculus Lab math engine", redirect_slashes=False)

if not IS_SERVERLESS:
    slots = BoundedSemaphore(4)
    if "forkserver" in get_all_start_methods():
        set_forkserver_preload(["engine"])
        context = get_context("forkserver")
    else:
        context = get_context("spawn")
else:
    slots = None
    context = None


class Problem(BaseModel):
    topic: Literal["limits", "derivatives", "integrals", "derivations"]
    expression: str = Field(min_length=1, max_length=240)
    point: str = Field(default="0", max_length=240)
    direction: Literal["both", "left", "right"] = "both"
    order: int = Field(default=1, ge=1, le=5)
    implicit: bool = False
    lower: str | None = Field(default=None, max_length=240)
    upper: str | None = Field(default=None, max_length=240)


class Submission(Problem):
    answer: str = Field(min_length=1, max_length=240)


def worker(pipe, action, data):
    try:
        pipe.send((200, action(data)))
    except (ValueError, SyntaxError, TypeError, NotImplementedError, ZeroDivisionError) as error:
        message = (
            str(error)
            if type(error) is ValueError
            else "Check the expression or try a simpler problem."
        )
        pipe.send((422, message))
    except Exception:
        pipe.send((422, "This problem could not be evaluated symbolically."))
    finally:
        pipe.close()


def run_serverless(action, data):
    use_alarm = hasattr(signal, "SIGALRM") and threading.current_thread() is threading.main_thread()
    previous_handler = None

    def on_timeout(_signum, _frame):
        raise TimeoutError()

    if use_alarm:
        previous_handler = signal.signal(signal.SIGALRM, on_timeout)
        signal.alarm(8)

    try:
        return action(data)
    except TimeoutError:
        raise HTTPException(504, "The computation took too long. Try a simpler expression.")
    except (ValueError, SyntaxError, TypeError, NotImplementedError, ZeroDivisionError) as error:
        message = (
            str(error)
            if type(error) is ValueError
            else "Check the expression or try a simpler problem."
        )
        raise HTTPException(422, message)
    except Exception:
        raise HTTPException(422, "This problem could not be evaluated symbolically.")
    finally:
        if use_alarm:
            signal.alarm(0)
            signal.signal(signal.SIGALRM, previous_handler)


def run(action, data):
    if IS_SERVERLESS:
        return run_serverless(action, data)
    if not slots.acquire(blocking=False):
        raise HTTPException(503, "The solver is busy. Please retry shortly.")
    try:
        receiver, sender = context.Pipe(duplex=False)
        with receiver, sender:
            process = context.Process(target=worker, args=(sender, action, data), daemon=True)
            process.start()
            sender.close()
            try:
                if not receiver.poll(6):
                    raise HTTPException(
                        504, "The computation took too long. Try a simpler expression."
                    )
                try:
                    status, result = receiver.recv()
                except EOFError:
                    raise HTTPException(
                        503, "The computation ended unexpectedly. Try a simpler expression."
                    )
            finally:
                if process.is_alive():
                    process.kill()
                process.join()
                process.close()
        if status != 200:
            raise HTTPException(status, result)
        return result
    finally:
        slots.release()


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/solve")
def solve(problem: Problem):
    return run(compute, problem.model_dump())


@app.post("/verify")
def check(problem: Submission):
    return run(verify, problem.model_dump())

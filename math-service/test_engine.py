import pytest
from fastapi.testclient import TestClient
from engine import compute, verify, parse
from main import app


@pytest.mark.parametrize(
    "topic,formula,options,expected",
    [
        ("limits", "sin(x)/x", {}, "1"),
        ("limits", "1/x", {"direction": "left"}, "-oo"),
        ("limits", "(2*x+1)/x", {"point": "inf"}, "2"),
        ("derivatives", "sin(x^2)", {}, "2*x*cos(x**2)"),
        ("derivatives", "x^2+y^2=25", {}, "-x/y"),
        ("derivatives", "x^4", {"order": 3}, "24*x"),
        ("integrals", "2*x*cos(x^2)", {}, "sin(x**2)"),
        ("integrals", "x*exp(x)", {}, "(x - 1)*exp(x)"),
        ("integrals", "1/(x*(x+1))", {"lower": "1", "upper": "2"}, "log(4/3)"),
        ("integrals", "x^2", {"lower": "0", "upper": "3"}, "9"),
        ("derivations", "exp(x)", {}, "exp(x)"),
    ],
)
def test_solution(topic, formula, options, expected):
    out = compute(dict(topic=topic, expression=formula, **options))
    assert (parse(out["expression"]) - parse(expected)).simplify() == 0 or out[
        "expression"
    ] == expected
    assert out["steps"]


def test_verify():
    assert verify(dict(topic="integrals", expression="2x", answer="x^2+9"))["correct"]
    assert verify(dict(topic="limits", expression="1/x", answer="DNE"))["correct"]


def test_real_domains_and_oscillation():
    assert (
        compute(dict(topic="limits", expression="sqrt(x)", direction="right"))["expression"] == "0"
    )
    assert compute(dict(topic="limits", expression="sqrt(x)", direction="left"))["special"] == "dne"
    assert (
        compute(dict(topic="limits", expression="sin(1/x)", direction="right"))["special"] == "dne"
    )
    assert compute(dict(topic="integrals", expression="1/x"))["expression"] == "log(Abs(x))"
    assert verify(dict(topic="integrals", expression="1/x", answer="log(Abs(x))+7"))["correct"]


def test_reject_call():
    with pytest.raises(ValueError):
        parse("open(123)")


def test_http_worker():
    out = TestClient(app).post("/solve", json={"topic": "limits", "expression": "sin(x)/x"})
    assert out.status_code == 200
    assert out.json()["expression"] == "1"

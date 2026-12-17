import ast
import re
import sympy as s
from sympy.calculus.util import continuous_domain

x, y = s.symbols("x y", real=True)
FUNCTIONS = {
    f.__name__: f
    for f in (
        s.sin,
        s.cos,
        s.tan,
        s.asin,
        s.acos,
        s.atan,
        s.exp,
        s.log,
        s.sqrt,
        s.Abs,
        s.sinh,
        s.cosh,
    )
}
NAMES = {"x": x, "y": y, "pi": s.pi, "e": s.E, "E": s.E, "oo": s.oo, "inf": s.oo}
OPERATORS = {
    ast.Add: lambda a, b: a + b,
    ast.Sub: lambda a, b: a - b,
    ast.Mult: lambda a, b: a * b,
    ast.Div: lambda a, b: a / b,
}


def parse(raw):
    if not raw or len(raw) > 240:
        raise ValueError("Enter an expression of up to 240 characters.")
    raw = raw.strip().replace("^", "**").replace("−", "-").replace("∞", "oo")
    raw = re.sub(r"(?<=[0-9)])\s*(?=[a-zA-Z(])", "*", raw)
    raw = re.sub(r"(?<=[xy])\s*(?=[xy(])", "*", raw)
    tree = ast.parse(raw, mode="eval")
    if sum(1 for _ in ast.walk(tree)) > 100:
        raise ValueError("This expression is too complex.")

    def visit(node):
        if isinstance(node, ast.Constant) and type(node.value) in (int, float):
            if abs(node.value) > 1_000_000:
                raise ValueError("Numeric literals must be within ±1,000,000.")
            return s.Rational(str(node.value))
        if isinstance(node, ast.Name) and node.id in NAMES:
            return NAMES[node.id]
        if isinstance(node, ast.UnaryOp) and type(node.op) in (ast.UAdd, ast.USub):
            value = visit(node.operand)
            return -value if isinstance(node.op, ast.USub) else value
        if (
            isinstance(node, ast.Call)
            and isinstance(node.func, ast.Name)
            and node.func.id in FUNCTIONS
            and len(node.args) == 1
            and not node.keywords
        ):
            return FUNCTIONS[node.func.id](visit(node.args[0]))
        if isinstance(node, ast.BinOp):
            a, b = visit(node.left), visit(node.right)
            if isinstance(node.op, ast.Pow):
                if b.is_number and (
                    b.is_finite is not True or b.is_real is not True or abs(b) > 100
                ):
                    raise ValueError("Numeric exponents must be within ±100.")
                if a.is_number and b.is_number and abs(a) > 1_000_000:
                    raise ValueError("Numeric power is too large.")
                return a**b
            if type(node.op) in OPERATORS:
                return OPERATORS[type(node.op)](a, b)
        raise ValueError(
            "Use numbers, x, y, and supported functions such as sin(x), exp(x), or log(x)."
        )

    return visit(tree.body)


def compute(p):
    topic, raw = p["topic"], p["expression"]
    steps = []

    def step(rule, expr):
        steps.append({"rule": rule, "latex": expr if isinstance(expr, str) else s.latex(expr)})

    def equality(a, b):
        return s.Eq(a, b, evaluate=False)

    if topic == "derivations":
        h = s.Symbol("h", real=True)
        if raw.strip() == "x^n":
            step("Write the difference quotient", r"\lim_{h\to0}\frac{(x+h)^n-x^n}{h}")
            step(
                "Expand by the binomial theorem for positive integer n",
                r"(x+h)^n=x^n+nx^{n-1}h+\sum_{k=2}^{n}\binom nk x^{n-k}h^k",
            )
            step("Cancel xⁿ and divide by h", r"nx^{n-1}+\sum_{k=2}^{n}\binom nk x^{n-k}h^{k-1}")
            step("Take the limit term by term", r"nx^{n-1}")
            return {"latex": r"nx^{n-1}\quad(n\in\mathbb{Z}_{>0})", "steps": steps, "graph": {}}
        f = parse(raw)
        step("Write the difference quotient", s.Limit((f.subs(x, x + h) - f) / h, h, 0, dir="+-"))
        if f == s.sin(x):
            step(
                "Apply the sine addition identity",
                r"\sin x\frac{\cos h-1}{h}+\cos x\frac{\sin h}{h}",
            )
            step(
                "Squeeze the sine quotient in radians",
                r"\cos h\le\frac{\sin h}{h}\le1\quad(0<|h|<\pi/2)",
            )
            step(
                "Rewrite the cosine quotient using the half-angle identity",
                r"\frac{\cos h-1}{h}=-\sin(h/2)\frac{\sin(h/2)}{h/2}\longrightarrow 0",
            )
            step("Substitute both limits", r"\sin x\cdot 0+\cos x\cdot 1")
        elif f == s.exp(x):
            step("Factor out the constant with respect to h", r"e^x\frac{e^h-1}{h}")
            step("Substitute using the inverse logarithm", r"u=e^h-1,\quad h=\log(1+u)")
            step(
                "Use the integral definition of the natural logarithm",
                r"\frac{\log(1+u)}{u}=\int_0^1\frac{dt}{1+ut}\longrightarrow1",
            )
            step("Take the reciprocal limit", r"e^x\lim_{u\to0}\frac{u}{\log(1+u)}=e^x")
        elif f == x or (f.is_Pow and f.base == x and f.exp.is_Integer and 1 <= f.exp <= 20):
            step(
                "Expand the numerator, cancel, and divide by h",
                s.expand((f.subs(x, x + h) - f) / h),
            )
        else:
            raise ValueError("Try x^n, a positive integer power up to 20, sin(x), or exp(x).")
        answer = s.limit((f.subs(x, x + h) - f) / h, h, 0, dir="+-")
        step("Evaluate the limit", answer)
        return result(answer, steps, f, answer)

    implicit = topic == "derivatives" and (p.get("implicit") or "=" in raw)
    if implicit:
        if p.get("order", 1) != 1:
            raise ValueError("Implicit equations currently support the first derivative.")
        parts = raw.split("=")
        if len(parts) != 2:
            raise ValueError("Enter an equation, for example x^2+y^2=25.")
        left, right = map(parse, parts)
        f = left - right
        if y not in f.free_symbols:
            raise ValueError("An implicit equation must contain y.")
        dy = s.Symbol("y'")
        step(
            "Differentiate both sides using the chain rule",
            equality(
                s.diff(left, x) + s.diff(left, y) * dy, s.diff(right, x) + s.diff(right, y) * dy
            ),
        )
        if s.diff(f, y) == 0:
            raise ValueError(
                "The equation does not determine a local derivative with respect to x."
            )
        answer = s.simplify(-s.diff(f, x) / s.diff(f, y))
        step(
            "Isolate dy/dx where the partial derivative with respect to y is nonzero",
            equality(dy, answer),
        )
        return result(answer, steps)

    f = parse(raw)
    if f.has(s.nan, s.zoo, s.oo, -s.oo) or f.free_symbols - {x}:
        raise ValueError("Enter a defined expression in x.")
    if topic == "limits":
        point = parse(p.get("point", "0"))
        if point.free_symbols or point.is_extended_real is not True:
            raise ValueError("Use a real limit point or ±inf.")
        direction = p.get("direction", "both")
        f_for_limit = f
        if point.is_finite:
            direct = f.subs(x, point)
            try:
                domain = continuous_domain(f, x, s.S.Reals)
                left_domain = domain.intersect(s.Interval.open(-s.oo, point))
                right_domain = domain.intersect(s.Interval.open(point, s.oo))
                left_valid = left_domain != s.EmptySet and left_domain.sup == point
                right_valid = right_domain != s.EmptySet and right_domain.inf == point
                if (direction != "right" and not left_valid) or (
                    direction != "left" and not right_valid
                ):
                    step("Check the real domain near the approach point", domain)
                    step(
                        "There are no domain points arbitrarily close from a requested side",
                        r"\text{The requested limit does not exist.}",
                    )
                    return {
                        "latex": r"\text{Does not exist}",
                        "steps": steps,
                        "graph": graph(f),
                        "special": "dne",
                    }
                if domain.contains(point) == s.true and direct.is_finite and direct.is_real:
                    limit_direction = {"left": "-", "right": "+", "both": "+-"}[direction]
                    step(
                        "Use continuity to substitute the approach point",
                        equality(s.Limit(f, x, point, dir=limit_direction), direct),
                    )
                    return result(direct, steps, f)
            except (NotImplementedError, ValueError):
                pass
            if f.is_rational_function(x) and direct.has(s.nan, s.zoo):
                canceled = s.cancel(f)
                if canceled != f:
                    step("Cancel common factors away from the limit point", equality(f, canceled))
                    f_for_limit = canceled
            if point == 0 and f == s.sin(x) / x:
                step("Apply the standard sine limit in radians", r"\lim_{x\to0}\frac{\sin x}{x}=1")
        if direction == "both" and point.is_finite:
            left, right = (s.limit(f_for_limit, x, point, dir=d) for d in ("-", "+"))
            if isinstance(left, s.AccumBounds) or isinstance(right, s.AccumBounds):
                step(
                    "The function does not approach a single value from both sides",
                    r"\text{The two-sided limit does not exist.}",
                )
                return {
                    "latex": r"\text{Does not exist}",
                    "steps": steps,
                    "graph": graph(f),
                    "special": "dne",
                }
            step("Evaluate the left-hand limit", equality(s.Limit(f, x, point, dir="-"), left))
            step("Evaluate the right-hand limit", equality(s.Limit(f, x, point, dir="+"), right))
            if left != right:
                step("The one-sided limits differ", r"\text{The two-sided limit does not exist.}")
                return {
                    "latex": r"\text{Does not exist}",
                    "steps": steps,
                    "graph": graph(f),
                    "special": "dne",
                }
            answer = left
            step("The one-sided limits agree", answer)
        else:
            d = "-" if direction == "left" else "+"
            if point.is_infinite:
                t = s.Symbol("t", positive=True)
                transformed = f.subs(x, (1 if point == s.oo else -1) / t)
                step(
                    "Rewrite the limit with a small positive variable",
                    s.Limit(transformed, t, 0, dir="+"),
                )
            answer = s.limit(f_for_limit, x, point, dir=d)
            if isinstance(answer, s.AccumBounds):
                step(
                    "The function does not approach a single value",
                    r"\text{The requested limit does not exist.}",
                )
                return {
                    "latex": r"\text{Does not exist}",
                    "steps": steps,
                    "graph": graph(f),
                    "special": "dne",
                }
            step("Evaluate the requested limit", equality(s.Limit(f, x, point, dir=d), answer))
        return result(answer, steps, f)

    if topic == "derivatives":
        current = f
        for _ in range(p.get("order", 1)):
            current = derivative(current, step, equality)
        answer = current if current.is_polynomial(x) else s.simplify(current)
        return result(answer, steps, f, answer)

    if topic == "integrals":
        antiderivative = integrate(f, step, equality)
        lower, upper = p.get("lower"), p.get("upper")
        if lower is None and upper is None:
            out = result(antiderivative, steps, f, antiderivative)
            out["latex"] += r" + C"
            step("Add the constant of integration", out["latex"])
            return out
        if lower is None or upper is None:
            raise ValueError("Enter both bounds for a definite integral.")
        a, b = parse(lower), parse(upper)
        if any(v.free_symbols or v.is_extended_real is not True for v in (a, b)):
            raise ValueError("Integration bounds must be real numbers or ±inf.")
        answer = s.integrate(f, (x, a, b))
        if (
            a.is_finite
            and b.is_finite
            and a != b
            and s.calculus.singularities(f, x).intersect(s.Interval(min(a, b), max(a, b)))
            == s.EmptySet
        ):
            step(
                "Apply the fundamental theorem of calculus",
                equality(
                    s.Integral(f, (x, a, b)),
                    s.Add(antiderivative.subs(x, b), -antiderivative.subs(x, a), evaluate=False),
                ),
            )
        else:
            step(
                "Evaluate the definite integral, using one-sided limits at improper endpoints",
                equality(s.Integral(f, (x, a, b)), answer),
            )
        step("Simplify the definite result", answer)
        out = result(answer, steps, f)
        if a.is_finite and b.is_finite:
            out["graph"]["bounds"] = [float(a), float(b)]
        return out
    raise ValueError("Choose a solver topic.")


def derivative(f, step, eq):
    d = s.Derivative(f, x, evaluate=False)
    answer = s.diff(f, x)
    a, b = s.fraction(f)
    if x in b.free_symbols and x in a.free_symbols:
        rule = "Apply the quotient rule"
        expanded = (
            s.Derivative(a, x, evaluate=False) * b - a * s.Derivative(b, x, evaluate=False)
        ) / b**2
    elif f.is_Add:
        step(
            "Differentiate each term by the sum rule",
            eq(d, s.Add(*(s.Derivative(term, x, evaluate=False) for term in f.args))),
        )
        combined = s.Add(*(derivative(term, step, eq) for term in f.args))
        step("Combine the differentiated terms", eq(d, combined))
        return combined
    elif f.is_Mul:
        constant, rest = f.as_independent(x, as_Add=False)
        if constant != 1:
            step(
                "Factor out the constant multiplier",
                eq(d, constant * s.Derivative(rest, x, evaluate=False)),
            )
            return constant * derivative(rest, step, eq)
        rule = "Apply the product rule"
        expanded = s.Add(
            *(
                s.Mul(s.Derivative(arg, x, evaluate=False), *(f.args[:i] + f.args[i + 1 :]))
                for i, arg in enumerate(f.args)
            )
        )
    elif f.is_Pow and x not in f.exp.free_symbols:
        rule = "Apply the power rule" if f.base == x else "Apply the power and chain rules"
        expanded = (
            f.exp
            * f.base ** (f.exp - 1)
            * (s.Derivative(f.base, x, evaluate=False) if f.base != x else 1)
        )
    elif f.is_Pow:
        rule = "Use logarithmic differentiation on intervals where the base is positive"
        expanded = f * (
            s.Derivative(f.exp, x, evaluate=False) * s.log(f.base)
            + f.exp * s.Derivative(f.base, x, evaluate=False) / f.base
        )
    elif len(f.args) == 1 and f.args[0] != x and x in f.free_symbols:
        rule = "Apply the chain rule"
        u = s.Dummy("u")
        expanded = s.diff(f.func(u), u).subs(u, f.args[0]) * s.Derivative(
            f.args[0], x, evaluate=False
        )
    else:
        rule = (
            "Differentiate the constant"
            if x not in f.free_symbols
            else "Apply the basic derivative rule"
        )
        expanded = answer
    step(rule, eq(d, expanded))
    if expanded != answer:
        step("Evaluate the remaining derivatives and simplify", answer)
    return answer


def integrate(f, step, eq):
    from sympy.integrals.manualintegrate import integral_steps

    if f.is_rational_function(x):
        partial = s.apart(f, x)
        if partial != f and partial.is_Add:
            step("Decompose into partial fractions", eq(f, partial))
            f = partial
    rule = integral_steps(f, x)

    def explain(r):
        name = type(r).__name__
        if name == "URule":
            step("Choose a substitution", eq(r.u_var, r.u_func))
            step(
                "Rewrite the integral in the substitution variable",
                s.Integral(r.substep.integrand, r.u_var),
            )
            explain(r.substep)
            step("Substitute back", real_logs(r.eval()) if f.is_rational_function(x) else r.eval())
        elif name == "PartsRule":
            v = r.v_step.eval()
            step(
                "Choose u and dv for integration by parts",
                r"u=" + s.latex(r.u) + r",\quad dv=" + s.latex(r.dv) + r"\,dx",
            )
            step(
                "Apply integration by parts",
                eq(
                    s.Integral(r.integrand, r.variable),
                    r.u * v - s.Integral(v * s.diff(r.u, r.variable), r.variable),
                ),
            )
            explain(r.second_step)
        elif name == "CyclicPartsRule":
            integral = s.Integral(r.integrand, r.variable)
            for part in r.parts_rules:
                v = part.v_step.eval()
                step(
                    "Apply integration by parts",
                    eq(
                        s.Integral(part.integrand, r.variable),
                        part.u * v - s.Integral(v * s.diff(part.u, r.variable), r.variable),
                    ),
                )
            terms = sum(
                (-1) ** index * part.u * part.v_step.eval()
                for index, part in enumerate(r.parts_rules)
            )
            step("Collect the repeated integral", eq(integral, terms + r.coefficient * integral))
            step("Solve for the integral", eq(integral, r.eval()))
        elif name == "AddRule":
            step(
                "Integrate each term separately",
                s.Add(*(s.Integral(t.integrand, t.variable) for t in r.substeps)),
            )
            for term in r.substeps:
                explain(term)
        elif name == "ConstantTimesRule":
            step(
                "Factor out the constant", r.constant * s.Integral(r.substep.integrand, r.variable)
            )
            explain(r.substep)
        elif name == "RewriteRule":
            step("Rewrite the integrand", eq(r.integrand, r.rewritten))
            explain(r.substep)
        elif name == "AlternativeRule":
            explain(r.alternatives[0])
        elif name == "ReciprocalRule":
            step(
                "Apply the logarithm rule on a real interval",
                eq(s.Integral(r.integrand, r.variable), real_logs(r.eval())),
            )
        else:
            labels = {
                "PowerRule": "Apply the power rule",
                "SinRule": "Integrate sine",
                "CosRule": "Integrate cosine",
                "ExpRule": "Integrate the exponential",
                "ConstantRule": "Integrate the constant",
            }
            step(
                labels.get(name, "Evaluate the resulting integral"),
                eq(s.Integral(r.integrand, r.variable), r.eval()),
            )

    answer = rule.eval()
    if answer.has(s.Integral):
        answer = s.integrate(f, x)
        step("Apply symbolic integration", eq(s.Integral(f, x), answer))
    else:
        explain(rule)
    if answer.has(s.Integral) or not s.simplify(s.diff(answer, x) - f).equals(0):
        raise ValueError("A supported elementary antiderivative could not be verified.")
    answer = real_logs(answer) if f.is_rational_function(x) else answer
    step("Combine the antiderivative terms", answer)
    return answer


def real_logs(expr):
    return expr.replace(
        lambda term: term.func == s.log
        and term.args[0].is_real is True
        and term.args[0].is_positive is not True,
        lambda term: s.log(s.Abs(term.args[0])),
    )


def remove_log_abs(expr):
    # On every connected interval where the argument is nonzero, both have the same derivative.
    return expr.replace(
        lambda term: term.func == s.log and term.args[0].func == s.Abs,
        lambda term: s.log(term.args[0].args[0]),
    )


def graph(f=None, secondary=None):
    if f is None:
        return {}
    return {
        "primary": s.sstr(f),
        **({"secondary": s.sstr(secondary)} if secondary is not None else {}),
    }


def result(answer, steps, f=None, secondary=None):
    if (
        answer.has(s.Integral, s.Derivative, s.Limit, s.nan, s.zoo)
        or answer.is_real is False
        and answer.is_infinite is not True
    ):
        raise ValueError("A supported real symbolic result could not be found.")
    return {
        "latex": s.latex(answer),
        "expression": s.sstr(answer),
        "steps": steps,
        "graph": graph(f, secondary),
    }


def verify(p):
    solution = compute(p)
    raw = p.get("answer", "").strip()
    if solution.get("special") == "dne":
        correct = raw.lower() in ("dne", "does not exist")
    elif solution.get("expression") is None:
        raise ValueError("This derivation does not support answer checking.")
    else:
        indefinite = p["topic"] == "integrals" and p.get("lower") is None
        if indefinite:
            raw = re.sub(r"\s*[+-]\s*[cC]\s*$", "", raw)
        answer, expected = parse(raw), parse(solution["expression"])
        correct = answer == expected
        if not correct and not (answer.has(s.oo, -s.oo, s.zoo, s.nan) or expected.has(s.oo, -s.oo)):
            difference = answer - expected
            if indefinite:
                difference = s.diff(remove_log_abs(difference), x)
            correct = s.simplify(difference).equals(0) is True
    return {"correct": correct, "solution": solution}

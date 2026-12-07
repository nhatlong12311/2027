"""Independent ODE fixtures for the editable Excel PK cross-check.

No engine or spreadsheet equations are imported. SciPy integrates the linear
one-compartment mass balance between actual infusion starts/ends and sampling
times. These fixtures cover a loading regimen, sampling before equilibrium,
and a prolonged constant regimen. Run only when regenerating references.
"""
import json
from pathlib import Path
from scipy.integrate import solve_ivp

CASES = [
    dict(key="A", scenario="Loading dose", cl=4, vd=50, load=1500,
         maintenance=1000, tau=12, sampleSeq=3, loadDurationH=2,
         peakTimeH=26, troughTimeH=35.5),
    dict(key="B", scenario="Before steady state", cl=2.5, vd=70, load=1200,
         maintenance=750, tau=24, sampleSeq=3, loadDurationH=2,
         peakTimeH=50, troughTimeH=71.5),
    dict(key="C", scenario="Long constant regimen, near equilibrium", cl=4,
         vd=50, load=800, maintenance=800, tau=8, sampleSeq=25,
         loadDurationH=1, peakTimeH=194, troughTimeH=199.5),
]
for case in CASES:
    seq = case["sampleSeq"]
    doses = [(i * case["tau"], i * case["tau"] + (1 if i else case["loadDurationH"]),
              case["maintenance"] if i else case["load"]) for i in range(seq + 1)]
    times = sorted({0, case["peakTimeH"], case["troughTimeH"],
                    *(t for a, b, _ in doses for t in (a, b))})
    concentration, observed = 0.0, {0: 0.0}
    for start, end in zip(times, times[1:]):
        midpoint = (start + end) / 2
        rate = sum(amount / (b - a) for a, b, amount in doses if a <= midpoint < b)
        solution = solve_ivp(lambda t, y: [(rate - case["cl"] * y[0]) / case["vd"]],
                             (start, end), [concentration], rtol=1e-12, atol=1e-13)
        assert solution.success
        concentration = float(solution.y[0, -1])
        observed[end] = concentration
    case["peak"] = observed[case["peakTimeH"]]
    case["trough"] = observed[case["troughTimeH"]]
    case["cmax"] = observed[(seq - 1) * case["tau"] + 1]
    case["cmin"] = observed[seq * case["tau"]]
    case["aucSs"] = case["maintenance"] * 24 / case["tau"] / case["cl"]

destination = Path(__file__).parent / "fixtures" / "pk-workbook-reference.json"
destination.write_text(json.dumps({"source": "Independent SciPy solve_ivp with infusion discontinuities, rtol=1e-12", "rows": CASES}, ensure_ascii=False, indent=2) + "\n")
print(destination)

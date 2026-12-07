"""Independent SciPy references for Carkeet (2015), DOI 10.1097/OPX.0000000000000513.
One-sided factors use scipy.stats.nct.ppf; pair factors use adaptive QUADPACK,
scipy.stats.chi2.sf and Brent roots, unlike JS fixed Gauss–Legendre quadrature.
Not required at runtime or for ordinary npm test. Run to regenerate fixture.
"""
from pathlib import Path
import json
import scipy
from scipy.integrate import quad
from scipy.optimize import brentq
from scipy.stats import norm, nct, chi2
from functools import lru_cache

coverage, confidence = .95, .95
z = norm.ppf((1+coverage)/2)
rows = []
for n in [2,3,5,17,30,97,150,1001,10001]:
    @lru_cache(None)
    def radius(u):
        x = u/n**.5
        return brentq(lambda r: norm.cdf(x+r)-norm.cdf(x-r)-coverage,z-1e-10,z+x+1,xtol=1e-13)
    def cdf(k):
        return quad(lambda u: 2*norm.pdf(u)*chi2.sf((n-1)*(radius(u)/k)**2,n-1),0,10,epsabs=2e-12,epsrel=2e-12)[0]
    def inverse(p):
        hi=2.
        while cdf(hi)<p: hi*=2
        return brentq(lambda k:cdf(k)-p,.01,hi,xtol=2e-12)
    tails=[(1-confidence)/2,(1+confidence)/2]
    rows.append({'n':n,'pair':[inverse(p) for p in tails], 'individual':(nct.ppf(tails,n-1,z*n**.5)/n**.5).tolist()})
Path(__file__).with_name('fixtures').joinpath('carkeet-scipy.json').write_text(json.dumps({'source':'Carkeet 2015 equations and Table 1/2, DOI 10.1097/OPX.0000000000000513','referenceSoftware':'SciPy '+scipy.__version__,'coverageP':coverage,'confidence':confidence,'rows':rows},indent=2)+'\n')
print(json.dumps(rows,indent=2))

"""Independent SciPy references for Lu (2016), equation 5. No study data."""
import json
import math
from pathlib import Path
from scipy.stats import nct, norm, t

z = norm.ppf(0.975)

def power(n, mu, sigma, delta):
    se = sigma * math.sqrt(1/n + z*z/(2*(n-1)))
    critical = t.ppf(0.975, n-1)
    return max(0.0, 1 - nct.cdf(critical, n-1, (delta-mu-z*sigma)/se)
               - nct.cdf(critical, n-1, (delta+mu-z*sigma)/se))

parameters = [(0,1,2.7,59), (.1,1,2.7,64), (.2,1,2.7,82),
              (.001167,.001129,.004,79), (0,1,2,19090),
              (0,.06,math.log(1.25),97)]
result = {
    'source': 'SciPy stats.nct.cdf/stats.t.ppf; Lu2016 equation 5; independent of JavaScript implementation',
    'power': [dict(mu=mu, sigma=sigma, delta=delta, n=n,
                   power=power(n,mu,sigma,delta)) for mu,sigma,delta,n in parameters],
    'cdf': [dict(t=x, df=df, nc=nc, value=float(nct.cdf(x,df,nc)))
            for x,df,nc in [(2,2,3),(2,96,3),(1.96,99999,3),
                            (2,10,-1),(2,100,12),(2,100,-12)]]
}
target = Path(__file__).with_name('fixtures') / 'lu-scipy.json'
target.write_text(json.dumps(result, indent=2) + '\n')
print(target)

# Viesti Kinstan tukeen (Olli lähettää, englanniksi)

Lähetetään MyKinstan chatissa (oikea alakulma) tai osoitteessa https://kinsta.com/docs/support/contact-support/.

---

Subject: Vulnerability protection (Patchstack) blocks every uncached request for 20 s on svenska-brunnslock-proto

Hi,

On our site **svenska-brunnslock-proto** (svenskabrunnslockproto.kinsta.cloud, Genero Oy Ab, created 4 Dec 2026) every uncached WordPress request took 20 to 25 seconds, including wp-admin and the REST API. Static files and a PHP file that does not load WordPress answered in under 0.2 s.

We measured the cause with a temporary plugin that timed the WordPress hooks and logged outgoing HTTP requests. During `plugins_loaded`, the Kinsta must-use plugin (Vulnerability protection, version 3.8.0) makes a blocking request to `https://api.patchstack.com/api/get-rules/3`. The request took 20.2 s and ended with HTTP 504. It happens on every request, so the failed result does not seem to be cached. All other WordPress work took about 0.03 s. Probably for the same reason, "Log in to WP Admin" in MyKinsta did not work for this site.

As a workaround, our own plugin now gives Patchstack requests a 3 second timeout and skips them for one hour after a failure. Protection stays on.

Could you please:
1. check why api.patchstack.com returns 504 or times out for this site (missing license or provisioning for a new site?), and
2. make sure a failed rules fetch does not block every request (shorter timeout, caching the failure, or fetching in the background)?

Thanks,
Olli Rimpiläinen, Genero

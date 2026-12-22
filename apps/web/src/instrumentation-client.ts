// Runs before the app hydrates. Zod otherwise probes `eval` to compile validators, which the CSP
// blocks and reports on every page that loads it.
import { z } from "zod";

z.config({ jitless: true });

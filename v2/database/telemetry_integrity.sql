-- Already applied to the existing project during V2.4.3 audit.
-- Run only on a compatible schema after validating historical observations.
ALTER TABLE public.solar_telemetry ADD CONSTRAINT solar_telemetry_valid_observations CHECK (
  isfinite(recorded_at) AND recorded_at >= '2000-01-01T00:00:00Z'::timestamptz
  AND num_nonnulls(load_w, grid_w, pv_w, battery_w, soc_pct, grid_v, mppt1_w, mppt2_w) > 0
  AND (grid_v IS NULL OR grid_v >= 0)
  AND (load_w IS NULL OR load_w BETWEEN -1000000000 AND 1000000000)
  AND (grid_w IS NULL OR grid_w BETWEEN -1000000000 AND 1000000000)
  AND (pv_w IS NULL OR pv_w BETWEEN -1000000000 AND 1000000000)
  AND (battery_w IS NULL OR battery_w BETWEEN -1000000000 AND 1000000000)
  AND (soc_pct IS NULL OR soc_pct BETWEEN -1000000000 AND 1000000000)
  AND (grid_v IS NULL OR grid_v BETWEEN -1000000000 AND 1000000000)
  AND (mppt1_w IS NULL OR mppt1_w BETWEEN -1000000000 AND 1000000000)
  AND (mppt2_w IS NULL OR mppt2_w BETWEEN -1000000000 AND 1000000000)
);

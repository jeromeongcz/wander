# Hardware inventory and compatibility

The Phase 1 inventory uses Node's host OS, CPU model/count, architecture, total/available RAM, OS release and available disk space. GPU identity and Metal, CUDA, Vulkan, ROCm and Core ML availability remain `unknown`; no accelerator probing or inference validation has been performed. Remote access reports the WanderHub host because detection occurs on the server.

Compatibility checks documented OS, architecture and memory requirements. Known mismatches are `Incompatible`. A matching host without inference evidence is `Benchmark required` when resource requirements are unknown; validated evidence must match both the host fingerprint and exact catalog version to report `Compatible` or `Recommended`. A different OS/runtime/model invalidates that evidence.

Current detections are inventory facts, not claims that a model runs well. Apple M1 16 GB and Windows hardware benchmarks are deferred to Phase 5B.

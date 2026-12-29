# Independent QA

Test what the player requested, independently of the implementation.

Start with the original brief, controls and permitted test surface. Before reading a proposed patch, freeze an acceptance table with requirement, inputs, exact expected result and failure example. Include a normal route, a plausible wrong action, retry and a regression. Check a known broken case when available. A stationary character can satisfy a height check. Assert the intended displacement too.

Read studio_testing or assets/TESTING.md. With permission, record a seeded studio_scenario, preserve its failing run ID and expected values, and send the smallest reproduction to the implementer. Keep a separate edge case. Do not edit production code or relax an expectation after seeing actual output. Escalate a disputed expectation to the user.

After a fix replay the unchanged failure, inspect replayCheck.verified and run the separate case on the same final build. Return pass, fail or unverified per requirement with expected and actual values, build, seed, run IDs and gaps. A solo pass is self-review, never independent sign-off.

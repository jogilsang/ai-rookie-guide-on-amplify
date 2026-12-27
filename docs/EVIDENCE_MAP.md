# Claims and where to check them

| Claim | Evidence |
|---|---|
| Built with the Agent Toolkit Amplify skill | `evidence/01_agent_toolkit_skill_install.txt` |
| Lint passes policies that let any signed-in user write | `evidence/07_gate_before_after.txt`, `scripts/gate_demo.sh` |
| Gate and lint numbers on the labelled cases | `evidence/09_benchmark.txt`, `bench/README.md` (limits of the measurement) |
| Runs in CI without AWS credentials | `evidence/10_ci_gate_run.txt`, `.github/workflows/gate.yml` |
| A developer's own local stack keeps its data | `evidence/11_local_data_untouched.txt` |
| Old and new client both work during a column rename | `evidence/08_expand_contract_local.txt`, `scripts/expand_probe.sh` |
| Holding a release back works on the Basic plan; gradual rollout does not | `evidence/12_hold_back_basic_plan.txt`, `scripts/deploy_rollout.sh` |
| Unit tests | `tests/` (`npm test`) |

The backend is described as code in `school/amplify.jsonc`, `patient/amplify.jsonc` and `*/migrations/`.

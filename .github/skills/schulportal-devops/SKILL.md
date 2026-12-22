---
name: schulportal-devops
description: 'Use for Schulportal local infrastructure, Docker Compose, CI/CD, and Kubernetes or Helm tasks.'
---

# Schulportal DevOps

## Local stack

- **Need a live API?** Reuse the running `dbildungs-iam-server` if available. Otherwise, follow the `Local Setup` section of the backend repo's `README.md`. Use the default Compose services (PostgreSQL, Keycloak, and Redis); add the `third-party` profile only if the task needs Kafka or privacyIDEA.
- **Need the browser UI?** Start the Vite dev server only if it is not already running. See the [frontend README](../../../README.md#compile-for-dev-with-hot-reload).
- **Network error or `/api` returns 502?** Compare the same request through the frontend (`https://localhost:8099/api`) and directly against the backend (`http://localhost:9090/api`). If only the proxied request fails, check [vite.config.ts](../../../vite.config.ts). If the direct request also fails, check the backend status and logs before restarting it. Inspect the API in Swagger at `http://localhost:9090/docs`.
- **Port `8099` or `9090` already in use?** Identify the listener. Reuse it if it is the expected service; do not stop an unidentified process.
- **Local login fails?** Check the Keycloak service logs for realm import errors. Open `http://localhost:8080` if you need the admin console.
- **Need direct access to a local backing service?** Check `dbildungs-iam-server/compose.yaml` for published ports and the active local configuration for credentials. Do not assume the running stack uses the defaults.

## CI/CD

- **Investigating a skipped or failed CI job?** Check the triggers and job conditions in the [client workflow](../../workflows/image-and-helm-publish-check-deploy-on-push-scheduled.yml). If the job calls a reusable workflow, inspect the version referenced there.
- **Missing SonarCloud coverage?** Check whether `tests_and_sonarcloud` ran, whether the tests produced `coverage/lcov.info`, and whether [sonar-project.properties](../../../sonar-project.properties) points to that report.
- **Debugging an image build or a deployment?** Check the [Dockerfile](../../../Dockerfile) for image build steps and the [Helm chart](../../../charts/schulportal-client/) for Kubernetes configuration.

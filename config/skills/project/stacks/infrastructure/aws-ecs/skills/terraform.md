## This infrastructure: AWS with ECS Fargate

Terraform @@V_TERRAFORM@@ · AWS provider ~> @@V_AWS_PROVIDER@@ · random ~> @@V_RANDOM_PROVIDER@@.

### Modules

| Module | Creates | Key inputs → outputs |
|---|---|---|
| `network` | VPC, 2 public + 2 private subnets, optional NAT | `enable_nat_gateway` → `task_subnet_ids`, `tasks_need_public_ip` |
| `ecr` | one immutable repository per image, lifecycle | `repositories` → `repository_urls` |
| `alb` | load balancer open to CloudFront only, backend target group, listener | `backend_port` → `dns_name`, `listener_arn` |
| `ecs-cluster` | cluster, the tasks' security group | `container_ports` → `tasks_security_group_id` |
| `rds` | Postgres in private subnets, `DATABASE_URL` secret | `url_scheme`, `engine_version` → `database_url_secret_arn` |
| `iam` | task execution role (reads the secrets), task role | `secret_arns` → role ARNs |
| `ecs-service` | task definition + service behind a target group | `image`, `port`, `secrets` → `service_name` |
| `ecs-migrations` | one-shot task definition (the backend's `migration` image) | `image` → `task_definition_family` |
| `frontend-static` | bucket + CloudFront, `/api/*` to the ALB | (hosting `static`) → `url`, `bucket_name` |
| `frontend-server` | frontend target group + listener rule, CloudFront | (hosting `server`) → `url`, `target_group_arn` |
| `github-oidc` | the deploy role GitHub's main branch assumes | `github_repo` → `role_arn` |
| `monitoring` | alarms: backend 5xx, no healthy backend | `alarm_actions` |

`environments/prod/main.tf` composes them; `frontend.tf` holds the hosting-specific part. This
project has only the frontend module of its hosting.

### Routing

CloudFront is the only public entry (HTTPS on its default domain). `/api/*` goes to the ALB with the
prefix stripped by a CloudFront Function, so the backend serves `/health`, `/foos`, as in
development. With server hosting, the other paths reach the ALB with a secret header that the
listener rule sends to the frontend's target group.

### Cost switches

Off by default: NAT gateway (tasks run in public subnets with a public IP, reachable only from the
ALB), Multi-AZ RDS. On: RDS deletion protection (turn it off and apply before a destroy).

### Traps

- **CI owns the running image.** The services ignore `task_definition` changes; Terraform only
  creates the first revision. Change cpu, memory or variables by registering a new revision in the
  deploy, or remove the `ignore_changes` for one apply.
- **The first apply needs images**: create `module.ecr` alone, push tag `initial`, then apply all.
- **RDS may not offer the newest Postgres major yet**: set `database_engine_version` to one it does.
- **One GitHub OIDC provider per account**: set `create_github_oidc_provider = false` when another
  project made it.
- **The ALB name is limited to 32 characters**: `local.name` cuts the project name.

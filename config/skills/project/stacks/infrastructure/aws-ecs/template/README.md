# infrastructure

Terraform for AWS: ECS Fargate, RDS Postgres, an ALB and CloudFront. Frontend hosting:
**@@FRONTEND_HOSTING@@**. Every command runs in the `terraform` container through make, with your
`~/.aws` mounted read-only (`AWS_PROFILE` and `AWS_REGION` in the root `.env`). The `terraform` skill
explains the layout and the deploy.

## First time

1. `make infra-bootstrap`: creates the state bucket and prints its name (`state_bucket`).
2. Move the bootstrap state into the bucket: add `terraform { backend "s3" {} }` to
   `bootstrap/backend.tf`, then
   `docker compose run --rm terraform -chdir=bootstrap init -migrate-state -backend-config=bucket=<bucket> -backend-config=key=@@PROJECT_SLUG@@/bootstrap/terraform.tfstate -backend-config=use_lockfile=true`.
3. `make infra-init bucket=<bucket>`.
4. Copy `environments/prod/terraform.tfvars.example` to `terraform.tfvars` and fill it in.
5. Create the image repositories first, push the first images tagged `initial`, then apply the rest:
   `docker compose run --rm terraform -chdir=environments/prod apply -target=module.ecr`, push,
   then `make infra-plan` and `make infra-apply`.

## Checks

`make infra-validate` runs `terraform fmt -check` and `validate` on both roots without AWS access. CI
runs it and never applies.

## Cost

Off by default: the NAT gateway (`enable_nat_gateway`), Multi-AZ RDS (`database_multi_az`).
CloudFront uses `PriceClass_100`.

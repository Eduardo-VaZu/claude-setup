---
name: terraform
description: How the infrastructure in infrastructure/ is laid out, validated and applied, and how a deploy runs. Use when creating or changing Terraform, adding a cloud resource, or preparing a deploy.
---
# Terraform

## Layout

```
infrastructure/
  bootstrap/              the state bucket; after the first apply its own state moves into it
  modules/<module>/       main.tf  variables.tf  outputs.tf
  environments/<env>/     main.tf (composes modules)  backend.tf  variables.tf  outputs.tf
                          terraform.tfvars.example
```

## Rules

- **State in the bucket, locked with `use_lockfile`.** Never a local state for an environment.
- `*.tfstate` and `*.tfvars` are ignored; only `terraform.tfvars.example` is committed.
- **CI runs `fmt -check` and `validate` and never applies.** `make infra-validate` is that check.
- **The pipeline signs in with OIDC**, never with stored access keys.
- Terraform runs in its container through `make` (`infra-validate`, `infra-plan`, `infra-apply`),
  with your cloud credentials mounted read-only.
- A module takes what it needs as variables and returns what others need as outputs; an environment
  only composes modules.

## Deploy

1. Build the images and push them to the registry.
2. Run the migrations task to completion.
3. Move the backend service onto the new image and wait until it is stable.
4. Frontend, by its hosting: **static** = upload the build to the bucket and invalidate the CDN;
   **server** = move its service onto the new image.

This project's frontend hosting is **@@FRONTEND_HOSTING@@**.

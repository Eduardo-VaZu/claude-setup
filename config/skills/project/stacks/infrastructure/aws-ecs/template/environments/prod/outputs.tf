output "url" {
  description = "The app, over HTTPS."
  value       = module.frontend.url
}

output "ecr_repositories" {
  value = module.ecr.repository_urls
}

output "cluster" {
  value = module.cluster.cluster_name
}

output "backend_service" {
  value = module.backend.service_name
}

output "migrations_task_family" {
  value = module.migrations.task_definition_family
}

output "github_deploy_role_arn" {
  description = "Set it as the AWS_ROLE_ARN variable of the deploy workflow."
  value       = module.github_oidc.role_arn
}

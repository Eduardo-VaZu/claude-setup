variable "name" {
  type = string
}

variable "github_repo" {
  description = "owner/name of the repository whose main branch may deploy."
  type        = string
}

variable "create_provider" {
  description = "An AWS account has one GitHub OIDC provider: false when another project created it."
  type        = bool
  default     = true
}

variable "ecr_repository_arns" {
  type = list(string)
}

variable "pass_role_arns" {
  description = "Task roles the pipeline hands to ECS."
  type        = list(string)
}

variable "site_bucket_arns" {
  description = "Buckets the pipeline uploads a static build to."
  type        = list(string)
  default     = []
}

variable "distribution_arns" {
  description = "CloudFront distributions the pipeline invalidates."
  type        = list(string)
}

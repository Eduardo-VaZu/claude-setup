variable "project" {
  description = "Name prefix of every resource (compose passes it as TF_VAR_project)."
  type        = string
}

variable "aws_region" {
  type = string
}

variable "image_tag" {
  description = "Tag of the images the first apply starts; CI owns the running tag after that."
  type        = string
  default     = "initial"
}

variable "github_repo" {
  description = "owner/name of the GitHub repository allowed to deploy."
  type        = string
}

variable "create_github_oidc_provider" {
  description = "false when another project in the account already created GitHub's OIDC provider."
  type        = bool
  default     = true
}

variable "enable_nat_gateway" {
  description = "Run the tasks in private subnets behind a NAT gateway (about 35 USD a month)."
  type        = bool
  default     = false
}

variable "database_engine_version" {
  description = "Postgres major version on RDS. Local development uses @@V_POSTGRES@@: keep them close."
  type        = string
  default     = "@@V_POSTGRES@@"
}

variable "database_multi_az" {
  type    = bool
  default = false
}

variable "database_deletion_protection" {
  description = "Turn it off and apply before destroying the environment."
  type        = bool
  default     = true
}

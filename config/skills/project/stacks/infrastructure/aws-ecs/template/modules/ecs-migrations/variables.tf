variable "name" {
  type = string
}

variable "image" {
  description = "The backend's migration image with its tag."
  type        = string
}

variable "execution_role_arn" {
  type = string
}

variable "task_role_arn" {
  type = string
}

variable "aws_region" {
  type = string
}

variable "secrets" {
  description = "Environment variables read from Secrets Manager: name => secret ARN."
  type        = map(string)
}

variable "log_retention_days" {
  type    = number
  default = 30
}

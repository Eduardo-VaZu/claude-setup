variable "name" {
  description = "Prefix of the role names."
  type        = string
}

variable "secret_arns" {
  description = "Secrets the tasks receive as environment variables."
  type        = list(string)
}

variable "name" {
  description = "Identifier of the database and prefix of its resources."
  type        = string
}

variable "vpc_id" {
  type = string
}

variable "subnet_ids" {
  description = "Private subnets."
  type        = list(string)
}

variable "client_security_group_id" {
  description = "The tasks' security group: the only one allowed in."
  type        = string
}

variable "database_name" {
  type = string
}

variable "username" {
  type    = string
  default = "app"
}

variable "url_scheme" {
  description = "Scheme of DATABASE_URL, as the backend's driver expects it."
  type        = string
}

variable "engine_version" {
  description = "Postgres major version. Check that RDS offers it in your region."
  type        = string
}

variable "instance_class" {
  type    = string
  default = "db.t4g.micro"
}

variable "allocated_storage" {
  description = "Storage in GB."
  type        = number
  default     = 20
}

variable "multi_az" {
  description = "A standby in a second zone; doubles the cost."
  type        = bool
  default     = false
}

variable "deletion_protection" {
  type    = bool
  default = true
}

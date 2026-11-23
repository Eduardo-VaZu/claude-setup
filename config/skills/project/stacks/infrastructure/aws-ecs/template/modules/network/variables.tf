variable "name" {
  description = "Name prefix of the network's resources."
  type        = string
}

variable "cidr_block" {
  description = "Address range of the VPC."
  type        = string
  default     = "10.0.0.0/16"
}

variable "enable_nat_gateway" {
  description = "A NAT gateway lets tasks run in the private subnets; it costs about 35 USD a month."
  type        = bool
  default     = false
}

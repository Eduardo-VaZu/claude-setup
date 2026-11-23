variable "name" {
  description = "Name of the load balancer (32 characters at most)."
  type        = string
}

variable "vpc_id" {
  type = string
}

variable "subnet_ids" {
  description = "Public subnets."
  type        = list(string)
}

variable "backend_port" {
  description = "Port the backend container listens on."
  type        = number
}

variable "name" {
  type = string
}

variable "vpc_id" {
  type = string
}

variable "alb_security_group_id" {
  type = string
}

variable "container_ports" {
  description = "Ports the load balancer reaches on the tasks."
  type        = list(number)
}

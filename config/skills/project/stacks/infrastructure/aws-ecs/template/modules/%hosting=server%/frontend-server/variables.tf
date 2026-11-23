variable "name" {
  type = string
}

variable "vpc_id" {
  type = string
}

variable "port" {
  description = "Port the frontend container listens on."
  type        = number
}

variable "listener_arn" {
  type = string
}

variable "alb_dns_name" {
  type = string
}

variable "price_class" {
  description = "PriceClass_100 serves from North America and Europe only, the cheapest."
  type        = string
  default     = "PriceClass_100"
}

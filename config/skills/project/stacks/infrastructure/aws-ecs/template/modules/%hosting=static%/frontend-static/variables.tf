variable "name" {
  type = string
}

variable "account_id" {
  description = "Makes the bucket name unique across AWS."
  type        = string
}

variable "alb_dns_name" {
  description = "Origin of /api/*."
  type        = string
}

variable "price_class" {
  description = "PriceClass_100 serves from North America and Europe only, the cheapest."
  type        = string
  default     = "PriceClass_100"
}

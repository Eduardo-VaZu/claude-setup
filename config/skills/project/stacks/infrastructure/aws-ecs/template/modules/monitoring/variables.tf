variable "name" {
  type = string
}

variable "alb_arn_suffix" {
  type = string
}

variable "backend_target_group_arn_suffix" {
  type = string
}

variable "error_threshold" {
  description = "5xx answers in five minutes that raise the alarm."
  type        = number
  default     = 10
}

variable "alarm_actions" {
  description = "Where an alarm notifies (an SNS topic ARN); empty only records it."
  type        = list(string)
  default     = []
}

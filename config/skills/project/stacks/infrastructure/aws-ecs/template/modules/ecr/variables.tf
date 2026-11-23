variable "project" {
  description = "Prefix of the repository names."
  type        = string
}

variable "repositories" {
  description = "Image names, one repository each."
  type        = list(string)
}

variable "keep_images" {
  description = "Images kept per repository."
  type        = number
  default     = 20
}

variable "force_delete" {
  description = "Allow destroying a repository that still has images."
  type        = bool
  default     = false
}

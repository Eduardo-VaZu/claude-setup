terraform {
  required_version = ">= @@V_TERRAFORM@@"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> @@V_AWS_PROVIDER@@"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> @@V_RANDOM_PROVIDER@@"
    }
  }
}

provider "aws" {
  region = var.aws_region
  default_tags {
    tags = { Project = var.project, Environment = "prod", ManagedBy = "terraform" }
  }
}

# Static hosting: the build in a bucket behind CloudFront; no frontend container.
module "frontend" {
  source       = "../../modules/frontend-static"
  name         = local.name
  account_id   = data.aws_caller_identity.current.account_id
  alb_dns_name = module.alb.dns_name
}

locals {
  frontend_repositories = []
  frontend_ports        = []
  site_bucket_arns      = [module.frontend.bucket_arn]
  distribution_arns     = [module.frontend.distribution_arn]
}

output "frontend_bucket" {
  value = module.frontend.bucket_name
}

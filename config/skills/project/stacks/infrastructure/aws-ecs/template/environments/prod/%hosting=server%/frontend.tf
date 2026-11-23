# Server hosting: the frontend is a container behind the load balancer, with CloudFront in front.
locals {
  frontend_port         = @@FRONTEND_PORT@@
  frontend_repositories = ["frontend"]
  frontend_ports        = [local.frontend_port]
  site_bucket_arns      = []
  distribution_arns     = ["arn:aws:cloudfront::${data.aws_caller_identity.current.account_id}:distribution/${module.frontend.distribution_id}"]
}

module "frontend" {
  source       = "../../modules/frontend-server"
  name         = local.name
  vpc_id       = module.network.vpc_id
  port         = local.frontend_port
  listener_arn = module.alb.listener_arn
  alb_dns_name = module.alb.dns_name
}

module "frontend_service" {
  source             = "../../modules/ecs-service"
  name               = "${local.name}-frontend"
  container_name     = "frontend"
  image              = "${module.ecr.repository_urls["frontend"]}:${var.image_tag}"
  port               = local.frontend_port
  cluster_arn        = module.cluster.cluster_arn
  subnet_ids         = module.network.task_subnet_ids
  security_group_id  = module.cluster.tasks_security_group_id
  assign_public_ip   = module.network.tasks_need_public_ip
  target_group_arn   = module.frontend.target_group_arn
  execution_role_arn = module.iam.execution_role_arn
  task_role_arn      = module.iam.task_role_arn
  aws_region         = var.aws_region
}

output "frontend_service" {
  value = module.frontend_service.service_name
}

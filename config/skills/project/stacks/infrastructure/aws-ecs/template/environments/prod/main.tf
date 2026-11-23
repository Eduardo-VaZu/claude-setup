# prod composes the modules; frontend.tf adds the frontend for this project's hosting
# (@@FRONTEND_HOSTING@@) and the locals the rest reads from it.
data "aws_caller_identity" "current" {}

locals {
  name         = "${substr(var.project, 0, 20)}-prod"
  backend_port = @@BACKEND_PORT@@
  repositories = concat(["backend", "backend-migration"], local.frontend_repositories)
}

module "network" {
  source             = "../../modules/network"
  name               = local.name
  enable_nat_gateway = var.enable_nat_gateway
}

module "ecr" {
  source       = "../../modules/ecr"
  project      = var.project
  repositories = local.repositories
}

module "alb" {
  source       = "../../modules/alb"
  name         = local.name
  vpc_id       = module.network.vpc_id
  subnet_ids   = module.network.public_subnet_ids
  backend_port = local.backend_port
}

module "cluster" {
  source                = "../../modules/ecs-cluster"
  name                  = local.name
  vpc_id                = module.network.vpc_id
  alb_security_group_id = module.alb.security_group_id
  container_ports       = concat([local.backend_port], local.frontend_ports)
}

module "database" {
  source                   = "../../modules/rds"
  name                     = local.name
  vpc_id                   = module.network.vpc_id
  subnet_ids               = module.network.private_subnet_ids
  client_security_group_id = module.cluster.tasks_security_group_id
  database_name            = replace(var.project, "-", "_")
  url_scheme               = "@@BACKEND_DATABASE_URL_SCHEME@@"
  engine_version           = var.database_engine_version
  multi_az                 = var.database_multi_az
  deletion_protection      = var.database_deletion_protection
}

module "iam" {
  source      = "../../modules/iam"
  name        = local.name
  secret_arns = [module.database.database_url_secret_arn]
}

module "backend" {
  source             = "../../modules/ecs-service"
  name               = "${local.name}-backend"
  container_name     = "backend"
  image              = "${module.ecr.repository_urls["backend"]}:${var.image_tag}"
  port               = local.backend_port
  cluster_arn        = module.cluster.cluster_arn
  subnet_ids         = module.network.task_subnet_ids
  security_group_id  = module.cluster.tasks_security_group_id
  assign_public_ip   = module.network.tasks_need_public_ip
  target_group_arn   = module.alb.backend_target_group_arn
  execution_role_arn = module.iam.execution_role_arn
  task_role_arn      = module.iam.task_role_arn
  aws_region         = var.aws_region
  environment        = { PORT = tostring(local.backend_port) }
  secrets            = { DATABASE_URL = module.database.database_url_secret_arn }
}

module "migrations" {
  source             = "../../modules/ecs-migrations"
  name               = "${local.name}-migrations"
  image              = "${module.ecr.repository_urls["backend-migration"]}:${var.image_tag}"
  execution_role_arn = module.iam.execution_role_arn
  task_role_arn      = module.iam.task_role_arn
  aws_region         = var.aws_region
  secrets            = { DATABASE_URL = module.database.database_url_secret_arn }
}

module "monitoring" {
  source                          = "../../modules/monitoring"
  name                            = local.name
  alb_arn_suffix                  = module.alb.arn_suffix
  backend_target_group_arn_suffix = module.alb.backend_target_group_arn_suffix
}

module "github_oidc" {
  source              = "../../modules/github-oidc"
  name                = local.name
  github_repo         = var.github_repo
  create_provider     = var.create_github_oidc_provider
  ecr_repository_arns = module.ecr.repository_arns
  pass_role_arns      = [module.iam.execution_role_arn, module.iam.task_role_arn]
  site_bucket_arns    = local.site_bucket_arns
  distribution_arns   = local.distribution_arns
}

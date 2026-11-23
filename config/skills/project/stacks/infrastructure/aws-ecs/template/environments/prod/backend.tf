# The state lives in the bootstrap bucket; make infra-init passes the bucket, key and lock.
terraform {
  backend "s3" {}
}

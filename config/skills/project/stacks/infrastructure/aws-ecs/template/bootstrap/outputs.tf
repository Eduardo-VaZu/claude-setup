output "state_bucket" {
  description = "Pass it to make infra-init bucket=<this>."
  value       = aws_s3_bucket.state.bucket
}

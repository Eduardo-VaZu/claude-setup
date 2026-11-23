output "role_arn" {
  description = "The AWS_ROLE_ARN variable of the deploy workflow."
  value       = aws_iam_role.deploy.arn
}

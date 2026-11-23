output "target_group_arn" {
  value = aws_lb_target_group.frontend.arn
}

output "distribution_id" {
  value = aws_cloudfront_distribution.this.id
}

output "url" {
  value = "https://${aws_cloudfront_distribution.this.domain_name}"
}

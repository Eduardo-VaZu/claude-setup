output "dns_name" {
  value = aws_lb.this.dns_name
}

output "arn_suffix" {
  value = aws_lb.this.arn_suffix
}

output "listener_arn" {
  value = aws_lb_listener.http.arn
}

output "backend_target_group_arn" {
  value = aws_lb_target_group.backend.arn
}

output "security_group_id" {
  value = aws_security_group.this.id
}

output "backend_target_group_arn_suffix" {
  value = aws_lb_target_group.backend.arn_suffix
}

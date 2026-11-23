output "alarm_names" {
  value = [aws_cloudwatch_metric_alarm.backend_5xx.alarm_name, aws_cloudwatch_metric_alarm.backend_unhealthy.alarm_name]
}

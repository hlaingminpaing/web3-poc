variable "aws_region" {
  description = "AWS region for the POC."
  type        = string
  default     = "ap-southeast-1"
}

variable "name" {
  description = "Name prefix for all resources."
  type        = string
  default     = "web3-devops-poc"
}

variable "vpc_cidr" {
  description = "CIDR block for the VPC."
  type        = string
  default     = "10.42.0.0/16"
}

variable "availability_zones" {
  description = "Availability zones for private and public subnets."
  type        = list(string)
  default     = ["ap-southeast-1a", "ap-southeast-1b"]
}

variable "kubernetes_version" {
  description = "EKS Kubernetes version."
  type        = string
  default     = "1.35"
}

variable "node_instance_type" {
  description = "Instance type for EKS managed nodes."
  type        = string
  default     = "m6i.xlarge"
}

variable "desired_size" {
  description = "Desired node count."
  type        = number
  default     = 2
}

variable "min_size" {
  description = "Minimum node count."
  type        = number
  default     = 1
}

variable "max_size" {
  description = "Maximum node count."
  type        = number
  default     = 4
}

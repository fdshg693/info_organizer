.PHONY: init plan apply destroy output fmt validate clean

init: ## Initialize Terraform providers and backend
	terraform init

plan: ## Preview infrastructure changes
	terraform plan

apply: ## Apply infrastructure changes
	terraform apply

destroy: ## Destroy all managed resources (use with caution)
	terraform destroy

output: ## Show Terraform outputs (Cloud Run URL, bucket name, etc.)
	terraform output

fmt: ## Format all .tf files
	terraform fmt -recursive

validate: ## Validate configuration syntax
	terraform validate

clean: ## Remove local Terraform cache (re-run 'make init' after this)
	rm -rf .terraform

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

.DEFAULT_GOAL := help

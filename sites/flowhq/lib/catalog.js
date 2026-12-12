export default {
  "revision": "2026-12-02.1",
  "status": "review-draft",
  "branding": "Exact approved logo pending recovery",
  "forms": [
    {
      "id": "new-customer-registration",
      "documentId": "FHQ-001",
      "title": "New customer registration",
      "group": "customer",
      "purpose": "Establish the business, authorized contacts and account ownership.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Business identity",
          "fields": [
            {
              "id": "legal_business_name",
              "label": "Legal business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "trading_name_and_entity_type",
              "label": "Trading name and entity type",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_registration_state",
              "label": "Business registration state",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_address",
              "label": "Business address",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "mailing_address_if_different",
              "label": "Mailing address if different",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "website_and_public_profiles",
              "label": "Website and public profiles",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "industry_and_services",
              "label": "Industry and services",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "service_area_and_locations",
              "label": "Service area and locations",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Authorized contacts",
          "fields": [
            {
              "id": "account_owner_name_and_role",
              "label": "Account owner name and role",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "owner_email",
              "label": "Owner email",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "owner_phone",
              "label": "Owner phone",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "billing_contact_name_and_email",
              "label": "Billing contact name and email",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "implementation_contact_name_and_email",
              "label": "Implementation contact name and email",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "authorized_approvers_and_spending_limits",
              "label": "Authorized approvers and spending limits",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "preferred_contact_channel_and_accessibility_needs",
              "label": "Preferred contact channel and accessibility needs",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Account setup",
          "fields": [
            {
              "id": "existing_software_and_migration_needs",
              "label": "Existing software and migration needs",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "staff_count_and_locations",
              "label": "Staff count and locations",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "desired_start_date_and_constraints",
              "label": "Desired start date and constraints",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "referral_source_and_representative",
              "label": "Referral source and representative",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "ownership_documentation_supplied_by_secure_channel",
              "label": "Ownership documentation supplied by secure channel",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "authorized_requester_confirmation",
              "label": "Authorized requester confirmation",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "business-discovery-questionnaire",
      "documentId": "FHQ-002",
      "title": "Business discovery questionnaire",
      "group": "customer",
      "purpose": "Define measurable goals and the current workflow before recommending a package.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Current operation",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "primary_business_goal",
              "label": "Primary business goal",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "ideal_customer_and_service_area",
              "label": "Ideal customer and service area",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "current_inquiry_channels",
              "label": "Current inquiry channels",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "monthly_inquiries_and_source_of_estimate",
              "label": "Monthly inquiries and source of estimate",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "average_job_value_and_source_of_estimate",
              "label": "Average job value and source of estimate",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "busy_seasons_and_capacity",
              "label": "Busy seasons and capacity",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Workflow and challenges",
          "fields": [
            {
              "id": "how_inquiries_are_received_and_assigned",
              "label": "How inquiries are received and assigned",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "how_estimates_are_created_and_approved",
              "label": "How estimates are created and approved",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "scheduling_and_dispatch_process",
              "label": "Scheduling and dispatch process",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "invoices_and_collection_process",
              "label": "Invoices and collection process",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "missed_inquiries_and_known_bottlenecks",
              "label": "Missed inquiries and known bottlenecks",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "current_systems_and_integrations",
              "label": "Current systems and integrations",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "accessibility_and_language_needs",
              "label": "Accessibility and language needs",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Success and constraints",
          "fields": [
            {
              "id": "top_three_priorities",
              "label": "Top three priorities",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "success_measures_and_baseline_evidence",
              "label": "Success measures and baseline evidence",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "budget_range_subject_to_written_quote",
              "label": "Budget range subject to written quote",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "target_dates_and_decision_makers",
              "label": "Target dates and decision makers",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "data_migration_scope",
              "label": "Data migration scope",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "security_or_regulatory_needs",
              "label": "Security or regulatory needs",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "out_of_scope_requirements",
              "label": "Out of scope requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "requester_name_and_date",
              "label": "Requester name and date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "package-selection",
      "documentId": "FHQ-003",
      "title": "Package selection",
      "group": "customer",
      "purpose": "Record the exact owner-approved commercial offer without initiating a payment.",
      "version": "2026-12-02.1",
      "legalReview": true,
      "sections": [
        {
          "title": "Approved offer",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "approved_quote_reference_and_revision",
              "label": "Approved quote reference and revision",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "selected_package_and_included_deliverables",
              "label": "Selected package and included deliverables",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "excluded_services",
              "label": "Excluded services",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "setup_fee_and_currency",
              "label": "Setup fee and currency",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "recurring_fee_and_billing_interval",
              "label": "Recurring fee and billing interval",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "add_ons_and_quantities",
              "label": "Add-ons and quantities",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "applicable_taxes_and_tax_basis",
              "label": "Applicable taxes and tax basis",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Commercial terms",
          "fields": [
            {
              "id": "discount_authorization_and_expiration",
              "label": "Discount authorization and expiration",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "minimum_term_if_any",
              "label": "Minimum term if any",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "renewal_and_cancellation_notice",
              "label": "Renewal and cancellation notice",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "external_costs_and_who_pays_them",
              "label": "External costs and who pays them",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "advertising_budget_and_management_fee_if_applicable",
              "label": "Advertising budget and management fee if applicable",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "payment_due_date_and_hosted_checkout_reference",
              "label": "Payment due date and hosted checkout reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "written_support_and_delivery_commitments",
              "label": "Written support and delivery commitments",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_authorized_name_and_role",
              "label": "Customer authorized name and role",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Acceptance record",
          "fields": [
            {
              "id": "customer_questions_or_requested_changes",
              "label": "Customer questions or requested changes",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "owner_approval_reference",
              "label": "Owner approval reference",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_signature_or_e_sign_audit_reference",
              "label": "Customer signature or e-sign audit reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_acceptance_date",
              "label": "Customer acceptance date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "company_countersignature_and_date",
              "label": "Company countersignature and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "website-design-intake",
      "documentId": "FHQ-004",
      "title": "Website design intake",
      "group": "customer",
      "purpose": "Capture the intended appearance and functionality for a complete website.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Design direction",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "website_goals_and_main_action",
              "label": "Website goals and main action",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "target_audience",
              "label": "Target audience",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "selected_style_and_reasons",
              "label": "Selected style and reasons",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "approved_logo_location_and_usage_rights",
              "label": "Approved logo location and usage rights",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "brand_colors_and_type_preferences",
              "label": "Brand colors and type preferences",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "reference_sites_and_specific_preferences",
              "label": "Reference sites and specific preferences",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "design_elements_to_avoid",
              "label": "Design elements to avoid",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Pages and features",
          "fields": [
            {
              "id": "required_pages_and_navigation",
              "label": "Required pages and navigation",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "service_detail_pages",
              "label": "Service detail pages",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "quote_or_booking_form_requirements",
              "label": "Quote or booking form requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "photo_gallery_and_captions",
              "label": "Photo gallery and captions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "reviews_approved_for_publication",
              "label": "Reviews approved for publication",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "languages_and_accessibility_requirements",
              "label": "Languages and accessibility requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "mobile_priorities",
              "label": "Mobile priorities",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "third_party_integrations",
              "label": "Third-party integrations",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Review and delivery",
          "fields": [
            {
              "id": "content_owner_and_approver",
              "label": "Content owner and approver",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "required_legal_page_sources",
              "label": "Required legal page sources",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "domain_and_existing_website_constraints",
              "label": "Domain and existing website constraints",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "asset_delivery_plan",
              "label": "Asset delivery plan",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "review_schedule_and_launch_target",
              "label": "Review schedule and launch target",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "requester_name_and_date",
              "label": "Requester name and date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "services-and-pricing-worksheet",
      "documentId": "FHQ-005",
      "title": "Services and pricing worksheet",
      "group": "customer",
      "purpose": "Document customer pricing rules for later owner review and configuration.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Service catalog",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "service_name_and_category",
              "label": "Service name and category",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "description_and_exclusions",
              "label": "Description and exclusions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "unit_of_measure",
              "label": "Unit of measure",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "base_price_and_currency",
              "label": "Base price and currency",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "minimum_charge",
              "label": "Minimum charge",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "options_and_price_adjustments",
              "label": "Options and price adjustments",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "travel_and_service_area_charges",
              "label": "Travel and service area charges",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Quote logic",
          "fields": [
            {
              "id": "labor_rate_and_time_assumptions",
              "label": "Labor rate and time assumptions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "materials_and_markup_basis",
              "label": "Materials and markup basis",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "tax_classification_for_cpa_review",
              "label": "Tax classification for CPA review",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "discount_eligibility_and_approval_limit",
              "label": "Discount eligibility and approval limit",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "deposit_policy_reference",
              "label": "Deposit policy reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "cancellation_or_reschedule_policy_reference",
              "label": "Cancellation or reschedule policy reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "when_an_inspection_is_required",
              "label": "When an inspection is required",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "when_pricing_must_be_manually_reviewed",
              "label": "When pricing must be manually reviewed",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Approval",
          "fields": [
            {
              "id": "worked_example_inputs_and_expected_total",
              "label": "Worked example inputs and expected total",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "rounding_rules",
              "label": "Rounding rules",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "effective_date_and_version",
              "label": "Effective date and version",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "evidence_supporting_published_prices",
              "label": "Evidence supporting published prices",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_approver_name",
              "label": "Business approver name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "signature_and_date",
              "label": "Signature and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "website-content-questionnaire",
      "documentId": "FHQ-006",
      "title": "Website content questionnaire",
      "group": "customer",
      "purpose": "Collect publication-ready business content and evidence for factual claims.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Business content",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "short_business_description",
              "label": "Short business description",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "full_company_story",
              "label": "Full company story",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "services_with_descriptions",
              "label": "Services with descriptions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "hours_and_holiday_exceptions",
              "label": "Hours and holiday exceptions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "address_and_service_areas",
              "label": "Address and service areas",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "public_phone_and_email",
              "label": "Public phone and email",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "primary_call_to_action",
              "label": "Primary call to action",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Proof and assets",
          "fields": [
            {
              "id": "licenses_and_expiration_dates_with_verification_links",
              "label": "Licenses and expiration dates with verification links",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "insurance_claims_approved_for_publication",
              "label": "Insurance claims approved for publication",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "warranties_and_limitations_with_policy_reference",
              "label": "Warranties and limitations with policy reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "reviews_with_permission_and_source",
              "label": "Reviews with permission and source",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "photos_and_captions_with_rights_confirmation",
              "label": "Photos and captions with rights confirmation",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "staff_biographies_with_permission",
              "label": "Staff biographies with permission",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "faqs_and_approved_answers",
              "label": "FAQs and approved answers",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "promotions_and_expiration_dates",
              "label": "Promotions and expiration dates",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Publication review",
          "fields": [
            {
              "id": "claims_that_must_not_be_used",
              "label": "Claims that must not be used",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "privacy_and_terms_approval_references",
              "label": "Privacy and terms approval references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "content_accessibility_requirements",
              "label": "Content accessibility requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "authorized_content_approver",
              "label": "Authorized content approver",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "approval_signature_and_date",
              "label": "Approval signature and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "domain-setup-authorization",
      "documentId": "FHQ-007",
      "title": "Domain setup authorization",
      "group": "customer",
      "purpose": "Authorize only the agreed domain connection work while preserving customer ownership.",
      "version": "2026-12-02.1",
      "legalReview": true,
      "sections": [
        {
          "title": "Domain ownership",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "domain_name",
              "label": "Domain name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "registered_owner",
              "label": "Registered owner",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "registrar_name",
              "label": "Registrar name",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "renewal_date_and_responsible_payer",
              "label": "Renewal date and responsible payer",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "existing_website_host",
              "label": "Existing website host",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "dns_provider",
              "label": "DNS provider",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "email_provider_and_critical_dns_records",
              "label": "Email provider and critical DNS records",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Limited authorization",
          "fields": [
            {
              "id": "exact_changes_authorized",
              "label": "Exact changes authorized",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "proposed_change_window",
              "label": "Proposed change window",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "records_to_preserve",
              "label": "Records to preserve",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "backup_and_rollback_plan",
              "label": "Backup and rollback plan",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "delegated_access_invitation_method",
              "label": "Delegated access invitation method",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "authorized_administrator_email",
              "label": "Authorized administrator email",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "access_expiration_date",
              "label": "Access expiration date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "no_domain_transfer_unless_separately_authorized",
              "label": "No domain transfer unless separately authorized",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Approval and closeout",
          "fields": [
            {
              "id": "customer_approver_name_and_role",
              "label": "Customer approver name and role",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_signature_and_date",
              "label": "Customer signature and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "company_operator_and_date",
              "label": "Company operator and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "changes_performed_and_verification",
              "label": "Changes performed and verification",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "access_removed_and_rollback_copy_delivered",
              "label": "Access removed and rollback copy delivered",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "software-configuration",
      "documentId": "FHQ-008",
      "title": "Software configuration",
      "group": "customer",
      "purpose": "Configure staff access, workflow and integrations using least privilege.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Account and staff",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "account_owner_email",
              "label": "Account owner email",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "staff_names_emails_and_roles",
              "label": "Staff names emails and roles",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "locations_and_assigned_teams",
              "label": "Locations and assigned teams",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "who_can_approve_quotes",
              "label": "Who can approve quotes",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "who_can_record_payments",
              "label": "Who can record payments",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "who_can_export_customer_data",
              "label": "Who can export customer data",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "access_removal_contact",
              "label": "Access removal contact",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Workflow",
          "fields": [
            {
              "id": "lead_routing_and_statuses",
              "label": "Lead routing and statuses",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "estimate_numbering_and_approval_rules",
              "label": "Estimate numbering and approval rules",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "working_hours_time_zone_and_capacity",
              "label": "Working hours time zone and capacity",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "scheduling_notice_and_buffers",
              "label": "Scheduling notice and buffers",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "job_stages_and_completion_requirements",
              "label": "Job stages and completion requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "invoice_terms_and_policy_references",
              "label": "Invoice terms and policy references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "reports_and_notification_preferences",
              "label": "Reports and notification preferences",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "data_import_mapping_and_retention_needs",
              "label": "Data import mapping and retention needs",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Implementation approval",
          "fields": [
            {
              "id": "requested_integrations_and_permissions",
              "label": "Requested integrations and permissions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "secure_credential_exchange_method",
              "label": "Secure credential exchange method",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "test_cases_and_expected_results",
              "label": "Test cases and expected results",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "training_requirements",
              "label": "Training requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_approver_name_and_date",
              "label": "Business approver name and date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "go_live_approval_reference",
              "label": "Go-live approval reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "payment-integration-checklist",
      "documentId": "FHQ-009",
      "title": "Payment integration checklist",
      "group": "customer",
      "purpose": "Connect Square through approved secure access without collecting card or login secrets.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Account and authorization",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "square_account_owner_contact",
              "label": "Square account owner contact",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "merchant_and_location_identifiers_if_approved_to_share",
              "label": "Merchant and location identifiers if approved to share",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "currency_and_business_location",
              "label": "Currency and business location",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "authorized_integration_approver",
              "label": "Authorized integration approver",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "sandbox_or_production_environment",
              "label": "Sandbox or production environment",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "required_permission_scope",
              "label": "Required permission scope",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "hosted_connection_or_authorization_reference",
              "label": "Hosted connection or authorization reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Sandbox acceptance",
          "fields": [
            {
              "id": "sandbox_connection_verified_by",
              "label": "Sandbox connection verified by",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "test_invoice_reference",
              "label": "Test invoice reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "hosted_checkout_opens_correctly",
              "label": "Hosted checkout opens correctly",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "successful_test_payment_evidence_reference",
              "label": "Successful test payment evidence reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "declined_test_payment_evidence_reference",
              "label": "Declined test payment evidence reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "webhook_signature_verification_evidence",
              "label": "Webhook signature verification evidence",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "duplicate_webhook_idempotency_evidence",
              "label": "Duplicate webhook idempotency evidence",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "totals_and_payment_state_reconciliation",
              "label": "Totals and payment state reconciliation",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Release control",
          "fields": [
            {
              "id": "production_activation_approval_reference",
              "label": "Production activation approval reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "unresolved_issues_and_owner",
              "label": "Unresolved issues and owner",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "access_revocation_instructions_delivered",
              "label": "Access revocation instructions delivered",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "reviewer_name_and_date",
              "label": "Reviewer name and date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_approval_signature_and_date",
              "label": "Customer approval signature and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "communication-consent",
      "documentId": "FHQ-010",
      "title": "Communication consent",
      "group": "customer",
      "purpose": "Record separate service and marketing preferences without bundling optional consent with purchase.",
      "version": "2026-12-02.1",
      "legalReview": true,
      "sections": [
        {
          "title": "Contact and scope",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "contact_name",
              "label": "Contact name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "email_address",
              "label": "Email address",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "mobile_phone",
              "label": "Mobile phone",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "service_messages_requested_and_channel",
              "label": "Service messages requested and channel",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "marketing_email_opt_in_or_decline",
              "label": "Marketing email opt-in or decline",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "marketing_text_opt_in_or_decline",
              "label": "Marketing text opt-in or decline",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "sender_identity_and_specific_purpose",
              "label": "Sender identity and specific purpose",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Disclosure and evidence",
          "fields": [
            {
              "id": "exact_consent_wording_version_shown",
              "label": "Exact consent wording version shown",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "whether_automated_calls_or_texts_are_proposed",
              "label": "Whether automated calls or texts are proposed",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "frequency_disclosure_shown",
              "label": "Frequency disclosure shown",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "msg_data_rates_may_apply_reply_stop",
              "label": "Msg & data rates may apply. Reply STOP",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "opt_out_and_help_method_shown",
              "label": "Opt-out and help method shown",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "privacy_notice_url_and_revision",
              "label": "Privacy notice URL and revision",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "consent_not_a_condition_of_purchase_disclosure",
              "label": "Consent not a condition of purchase disclosure",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "no_prechecked_opt_in_confirmation",
              "label": "No prechecked opt-in confirmation",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Consent record",
          "fields": [
            {
              "id": "selections_and_permitted_channels",
              "label": "Selections and permitted channels",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "consent_giver_name_and_authority",
              "label": "Consent giver name and authority",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "signature_or_electronic_audit_reference",
              "label": "Signature or electronic audit reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "consent_date_time_and_time_zone",
              "label": "Consent date time and time zone",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "withdrawal_date_scope_and_processing_record",
              "label": "Withdrawal date scope and processing record",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "suppression_record_reference",
              "label": "Suppression record reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "customer-service-agreement",
      "documentId": "FHQ-011",
      "title": "Customer service agreement",
      "group": "customer",
      "purpose": "Prepare a complete service agreement schedule for attorney review before signature.",
      "version": "2026-12-02.1",
      "legalReview": true,
      "sections": [
        {
          "title": "Parties and scope",
          "fields": [
            {
              "id": "company_legal_entity_and_address",
              "label": "Company legal entity and address",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_legal_entity_and_address",
              "label": "Customer legal entity and address",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "authorized_signers_and_notice_contacts",
              "label": "Authorized signers and notice contacts",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "statement_of_work_and_deliverables",
              "label": "Statement of work and deliverables",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_responsibilities_and_dependencies",
              "label": "Customer responsibilities and dependencies",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "exclusions_and_third_party_services",
              "label": "Exclusions and third-party services",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "delivery_milestones_and_acceptance_criteria",
              "label": "Delivery milestones and acceptance criteria",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "written_change_control_process",
              "label": "Written change control process",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Commercial schedule",
          "fields": [
            {
              "id": "approved_pricing_schedule_reference",
              "label": "Approved pricing schedule reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "fees_taxes_and_billing_dates",
              "label": "Fees taxes and billing dates",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "renewal_term_and_cancellation_process",
              "label": "Renewal term and cancellation process",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "refund_and_dispute_policy_for_attorney_review",
              "label": "Refund and dispute policy for attorney review",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "data_ownership_export_and_deletion_terms",
              "label": "Data ownership export and deletion terms",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "ip_ownership_and_asset_license_terms",
              "label": "IP ownership and asset license terms",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "privacy_security_and_processor_responsibilities",
              "label": "Privacy security and processor responsibilities",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "support_hours_and_service_commitments",
              "label": "Support hours and service commitments",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Counsel review and execution",
          "fields": [
            {
              "id": "liability_indemnity_and_warranty_terms_approved_by_counsel",
              "label": "Liability indemnity and warranty terms approved by counsel",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "termination_and_transition_duties",
              "label": "Termination and transition duties",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "governing_law_dispute_and_notice_terms",
              "label": "Governing law dispute and notice terms",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "attorney_approval_reference_and_agreement_revision",
              "label": "Attorney approval reference and agreement revision",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_name_role_signature_and_date",
              "label": "Customer name role signature and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "company_name_role_signature_and_date",
              "label": "Company name role signature and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "website-launch-approval",
      "documentId": "FHQ-012",
      "title": "Website launch approval",
      "group": "customer",
      "purpose": "Confirm the complete customer website and record explicit publication approval.",
      "version": "2026-12-02.1",
      "legalReview": true,
      "sections": [
        {
          "title": "Release identity",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "preview_url",
              "label": "Preview URL",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "release_revision",
              "label": "Release revision",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "domain_and_publication_destination",
              "label": "Domain and publication destination",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "content_and_asset_approval_reference",
              "label": "Content and asset approval reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "approved_service_and_pricing_references",
              "label": "Approved service and pricing references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Acceptance checks",
          "fields": [
            {
              "id": "navigation_and_all_links_verified",
              "label": "Navigation and all links verified",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "mobile_layout_and_accessibility_review",
              "label": "Mobile layout and accessibility review",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "forms_successfully_submitted_and_visible_to_owner",
              "label": "Forms successfully submitted and visible to owner",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "notifications_verified_or_explicitly_held",
              "label": "Notifications verified or explicitly held",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "legal_pages_and_contact_details_verified",
              "label": "Legal pages and contact details verified",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "seo_and_social_preview_checked",
              "label": "SEO and social preview checked",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "domain_dns_ssl_and_email_preservation_checked",
              "label": "Domain DNS SSL and email preservation checked",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "analytics_and_consent_settings_checked",
              "label": "Analytics and consent settings checked",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Launch decision",
          "fields": [
            {
              "id": "open_issues_and_agreed_exceptions",
              "label": "Open issues and agreed exceptions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "rollback_plan_and_responsible_contact",
              "label": "Rollback plan and responsible contact",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "training_and_account_handover_complete",
              "label": "Training and account handover complete",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "approve_publication_or_hold",
              "label": "Approve publication or hold",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "authorized_customer_name_and_role",
              "label": "Authorized customer name and role",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_signature_and_date",
              "label": "Customer signature and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "company_release_operator_and_date",
              "label": "Company release operator and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "change-request-form",
      "documentId": "FHQ-013",
      "title": "Change request form",
      "group": "customer",
      "purpose": "Agree on the effect of a change before implementing or billing it.",
      "version": "2026-12-02.1",
      "legalReview": true,
      "sections": [
        {
          "title": "Requested change",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "request_title",
              "label": "Request title",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "current_behavior_and_requested_behavior",
              "label": "Current behavior and requested behavior",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "reason_and_business_value",
              "label": "Reason and business value",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "affected_pages_systems_or_documents",
              "label": "Affected pages systems or documents",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "supporting_references",
              "label": "Supporting references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "priority_and_desired_date",
              "label": "Priority and desired date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Impact assessment",
          "fields": [
            {
              "id": "scope_and_exclusions",
              "label": "Scope and exclusions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "implementation_effort_estimate",
              "label": "Implementation effort estimate",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "price_and_tax_impact_subject_to_approved_quote",
              "label": "Price and tax impact subject to approved quote",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "schedule_impact",
              "label": "Schedule impact",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "security_privacy_and_access_impact",
              "label": "Security privacy and access impact",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "test_and_acceptance_criteria",
              "label": "Test and acceptance criteria",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "rollback_plan",
              "label": "Rollback plan",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Decision",
          "fields": [
            {
              "id": "approved_quote_or_no_cost_authorization_reference",
              "label": "Approved quote or no-cost authorization reference",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "approve_decline_or_defer",
              "label": "Approve decline or defer",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_approver_name",
              "label": "Customer approver name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_signature_and_date",
              "label": "Customer signature and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "company_approver_signature_and_date",
              "label": "Company approver signature and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "completion_and_acceptance_evidence",
              "label": "Completion and acceptance evidence",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "cancellation-request",
      "documentId": "FHQ-014",
      "title": "Cancellation request",
      "group": "customer",
      "purpose": "Confirm cancellation authority, timing and a safe data handover.",
      "version": "2026-12-02.1",
      "legalReview": true,
      "sections": [
        {
          "title": "Account and request",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "account_reference",
              "label": "Account reference",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "authorized_requester_name_and_role",
              "label": "Authorized requester name and role",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "requested_cancellation_date",
              "label": "Requested cancellation date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "services_to_cancel",
              "label": "Services to cancel",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "services_to_retain",
              "label": "Services to retain",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "reason_optional",
              "label": "Reason optional",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "contact_for_confirmation",
              "label": "Contact for confirmation",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Offboarding plan",
          "fields": [
            {
              "id": "applicable_agreement_and_notice_terms",
              "label": "Applicable agreement and notice terms",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "final_billing_review_reference",
              "label": "Final billing review reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "refund_request_for_separate_owner_decision",
              "label": "Refund request for separate owner decision",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "data_export_scope_and_secure_delivery_contact",
              "label": "Data export scope and secure delivery contact",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "domain_ownership_and_transfer_plan",
              "label": "Domain ownership and transfer plan",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "third_party_services_customer_must_cancel",
              "label": "Third-party services customer must cancel",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "access_revocation_and_integration_disconnect_plan",
              "label": "Access revocation and integration disconnect plan",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "retention_deletion_and_legal_hold_review",
              "label": "Retention deletion and legal hold review",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Completion",
          "fields": [
            {
              "id": "owner_review_and_effective_date",
              "label": "Owner review and effective date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "export_delivered_and_acknowledged",
              "label": "Export delivered and acknowledged",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "access_revoked_and_domains_verified",
              "label": "Access revoked and domains verified",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "deletion_or_retention_confirmation",
              "label": "Deletion or retention confirmation",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_signature_and_date",
              "label": "Customer signature and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "company_reviewer_name_and_date",
              "label": "Company reviewer name and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "automotive-intake",
      "documentId": "FHQ-015",
      "title": "Automotive intake",
      "group": "industry",
      "purpose": "Capture automotive requirements for a complete business configuration.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Business and workflow",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "primary_contact_name_and_email",
              "label": "Primary contact name and email",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_services_and_customer_types",
              "label": "Main services and customer types",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "current_inquiry_to_completion_workflow",
              "label": "Current inquiry to completion workflow",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "locations_hours_and_service_areas",
              "label": "Locations hours and service areas",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_bottlenecks_and_desired_outcomes",
              "label": "Main bottlenecks and desired outcomes",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Industry requirements",
          "fields": [
            {
              "id": "vehicle_makes_years_and_services_supported",
              "label": "Vehicle makes years and services supported",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "ppf_wrap_detailing_repair_tuning_or_other_scope",
              "label": "PPF wrap detailing repair tuning or other scope",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "vin_and_vehicle_data_needed_at_quote_time",
              "label": "VIN and vehicle data needed at quote time",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "vehicle_condition_photos_and_prior_damage_process",
              "label": "Vehicle condition photos and prior damage process",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "parts_sourcing_and_customer_supplied_parts_policy",
              "label": "Parts sourcing and customer supplied parts policy",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "warranty_and_aftercare_policies",
              "label": "Warranty and aftercare policies",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "inspection_test_drive_and_release_authorizations",
              "label": "Inspection test-drive and release authorizations",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "emissions_and_specialty_licensing_restrictions",
              "label": "Emissions and specialty licensing restrictions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Website and system setup",
          "fields": [
            {
              "id": "required_service_pages_and_lead_questions",
              "label": "Required service pages and lead questions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "quote_fields_and_mandatory_inspection_triggers",
              "label": "Quote fields and mandatory inspection triggers",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "scheduling_resources_capacity_and_time_zone",
              "label": "Scheduling resources capacity and time zone",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "approved_claims_pricing_and_proof_references",
              "label": "Approved claims pricing and proof references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "integrations_and_migration_requirements",
              "label": "Integrations and migration requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "sensitive_information_to_exclude",
              "label": "Sensitive information to exclude",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_approver_name_and_date",
              "label": "Business approver name and date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "outstanding_questions_before_configuration",
              "label": "Outstanding questions before configuration",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "hvac-intake",
      "documentId": "FHQ-016",
      "title": "HVAC intake",
      "group": "industry",
      "purpose": "Capture hvac requirements for a complete business configuration.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Business and workflow",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "primary_contact_name_and_email",
              "label": "Primary contact name and email",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_services_and_customer_types",
              "label": "Main services and customer types",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "current_inquiry_to_completion_workflow",
              "label": "Current inquiry to completion workflow",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "locations_hours_and_service_areas",
              "label": "Locations hours and service areas",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_bottlenecks_and_desired_outcomes",
              "label": "Main bottlenecks and desired outcomes",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Industry requirements",
          "fields": [
            {
              "id": "residential_commercial_or_refrigeration_services",
              "label": "Residential commercial or refrigeration services",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "system_types_brands_and_equipment_supported",
              "label": "System types brands and equipment supported",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "license_number_classification_expiration_and_verification",
              "label": "License number classification expiration and verification",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "emergency_service_coverage_and_dispatch_hours",
              "label": "Emergency service coverage and dispatch hours",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "site_access_equipment_location_and_safety_constraints",
              "label": "Site access equipment location and safety constraints",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "diagnostic_maintenance_and_installation_quote_inputs",
              "label": "Diagnostic maintenance and installation quote inputs",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "permits_refrigerant_handling_and_inspection_requirements",
              "label": "Permits refrigerant handling and inspection requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "warranty_maintenance_plan_and_callback_policies",
              "label": "Warranty maintenance plan and callback policies",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Website and system setup",
          "fields": [
            {
              "id": "required_service_pages_and_lead_questions",
              "label": "Required service pages and lead questions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "quote_fields_and_mandatory_inspection_triggers",
              "label": "Quote fields and mandatory inspection triggers",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "scheduling_resources_capacity_and_time_zone",
              "label": "Scheduling resources capacity and time zone",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "approved_claims_pricing_and_proof_references",
              "label": "Approved claims pricing and proof references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "integrations_and_migration_requirements",
              "label": "Integrations and migration requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "sensitive_information_to_exclude",
              "label": "Sensitive information to exclude",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_approver_name_and_date",
              "label": "Business approver name and date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "outstanding_questions_before_configuration",
              "label": "Outstanding questions before configuration",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "plumbing-intake",
      "documentId": "FHQ-017",
      "title": "Plumbing intake",
      "group": "industry",
      "purpose": "Capture plumbing requirements for a complete business configuration.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Business and workflow",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "primary_contact_name_and_email",
              "label": "Primary contact name and email",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_services_and_customer_types",
              "label": "Main services and customer types",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "current_inquiry_to_completion_workflow",
              "label": "Current inquiry to completion workflow",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "locations_hours_and_service_areas",
              "label": "Locations hours and service areas",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_bottlenecks_and_desired_outcomes",
              "label": "Main bottlenecks and desired outcomes",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Industry requirements",
          "fields": [
            {
              "id": "residential_commercial_and_specialty_services",
              "label": "Residential commercial and specialty services",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "license_number_classification_expiration_and_verification",
              "label": "License number classification expiration and verification",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "emergency_calls_and_dispatch_limits",
              "label": "Emergency calls and dispatch limits",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "fixture_pipe_water_heater_and_drainage_quote_inputs",
              "label": "Fixture pipe water heater and drainage quote inputs",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "site_access_shutoff_and_hazard_information",
              "label": "Site access shutoff and hazard information",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "inspection_permits_and_utility_coordination",
              "label": "Inspection permits and utility coordination",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "material_pricing_and_inspection_dependent_estimates",
              "label": "Material pricing and inspection-dependent estimates",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "warranty_cleanup_and_follow_up_requirements",
              "label": "Warranty cleanup and follow-up requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Website and system setup",
          "fields": [
            {
              "id": "required_service_pages_and_lead_questions",
              "label": "Required service pages and lead questions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "quote_fields_and_mandatory_inspection_triggers",
              "label": "Quote fields and mandatory inspection triggers",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "scheduling_resources_capacity_and_time_zone",
              "label": "Scheduling resources capacity and time zone",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "approved_claims_pricing_and_proof_references",
              "label": "Approved claims pricing and proof references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "integrations_and_migration_requirements",
              "label": "Integrations and migration requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "sensitive_information_to_exclude",
              "label": "Sensitive information to exclude",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_approver_name_and_date",
              "label": "Business approver name and date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "outstanding_questions_before_configuration",
              "label": "Outstanding questions before configuration",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "electrical-intake",
      "documentId": "FHQ-018",
      "title": "Electrical intake",
      "group": "industry",
      "purpose": "Capture electrical requirements for a complete business configuration.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Business and workflow",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "primary_contact_name_and_email",
              "label": "Primary contact name and email",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_services_and_customer_types",
              "label": "Main services and customer types",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "current_inquiry_to_completion_workflow",
              "label": "Current inquiry to completion workflow",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "locations_hours_and_service_areas",
              "label": "Locations hours and service areas",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_bottlenecks_and_desired_outcomes",
              "label": "Main bottlenecks and desired outcomes",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Industry requirements",
          "fields": [
            {
              "id": "residential_commercial_and_specialty_services",
              "label": "Residential commercial and specialty services",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "license_number_classification_expiration_and_verification",
              "label": "License number classification expiration and verification",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "panels_voltage_loads_and_installation_quote_inputs",
              "label": "Panels voltage loads and installation quote inputs",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "power_isolation_access_and_hazard_procedures",
              "label": "Power isolation access and hazard procedures",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "emergency_service_hours_and_coverage",
              "label": "Emergency service hours and coverage",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "permits_inspection_and_utility_coordination",
              "label": "Permits inspection and utility coordination",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "material_scope_exclusions_and_estimate_assumptions",
              "label": "Material scope exclusions and estimate assumptions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "warranty_testing_and_completion_evidence",
              "label": "Warranty testing and completion evidence",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Website and system setup",
          "fields": [
            {
              "id": "required_service_pages_and_lead_questions",
              "label": "Required service pages and lead questions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "quote_fields_and_mandatory_inspection_triggers",
              "label": "Quote fields and mandatory inspection triggers",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "scheduling_resources_capacity_and_time_zone",
              "label": "Scheduling resources capacity and time zone",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "approved_claims_pricing_and_proof_references",
              "label": "Approved claims pricing and proof references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "integrations_and_migration_requirements",
              "label": "Integrations and migration requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "sensitive_information_to_exclude",
              "label": "Sensitive information to exclude",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_approver_name_and_date",
              "label": "Business approver name and date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "outstanding_questions_before_configuration",
              "label": "Outstanding questions before configuration",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "cleaning-intake",
      "documentId": "FHQ-019",
      "title": "Cleaning intake",
      "group": "industry",
      "purpose": "Capture cleaning requirements for a complete business configuration.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Business and workflow",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "primary_contact_name_and_email",
              "label": "Primary contact name and email",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_services_and_customer_types",
              "label": "Main services and customer types",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "current_inquiry_to_completion_workflow",
              "label": "Current inquiry to completion workflow",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "locations_hours_and_service_areas",
              "label": "Locations hours and service areas",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_bottlenecks_and_desired_outcomes",
              "label": "Main bottlenecks and desired outcomes",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Industry requirements",
          "fields": [
            {
              "id": "residential_commercial_turnover_or_specialty_cleaning",
              "label": "Residential commercial turnover or specialty cleaning",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "square_footage_rooms_frequency_and_property_type",
              "label": "Square footage rooms frequency and property type",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "scope_by_room_and_deep_clean_add_ons",
              "label": "Scope by room and deep-clean add-ons",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "supplies_allergies_pets_and_restricted_surfaces",
              "label": "Supplies allergies pets and restricted surfaces",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "keys_access_codes_and_secure_handling_procedure",
              "label": "Keys access codes and secure handling procedure",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "staffing_availability_and_recurring_schedule",
              "label": "Staffing availability and recurring schedule",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "damage_reporting_and_satisfaction_policies",
              "label": "Damage reporting and satisfaction policies",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "photos_permissions_and_checklist_acceptance",
              "label": "Photos permissions and checklist acceptance",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Website and system setup",
          "fields": [
            {
              "id": "required_service_pages_and_lead_questions",
              "label": "Required service pages and lead questions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "quote_fields_and_mandatory_inspection_triggers",
              "label": "Quote fields and mandatory inspection triggers",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "scheduling_resources_capacity_and_time_zone",
              "label": "Scheduling resources capacity and time zone",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "approved_claims_pricing_and_proof_references",
              "label": "Approved claims pricing and proof references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "integrations_and_migration_requirements",
              "label": "Integrations and migration requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "sensitive_information_to_exclude",
              "label": "Sensitive information to exclude",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_approver_name_and_date",
              "label": "Business approver name and date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "outstanding_questions_before_configuration",
              "label": "Outstanding questions before configuration",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "landscaping-intake",
      "documentId": "FHQ-020",
      "title": "Landscaping intake",
      "group": "industry",
      "purpose": "Capture landscaping requirements for a complete business configuration.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Business and workflow",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "primary_contact_name_and_email",
              "label": "Primary contact name and email",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_services_and_customer_types",
              "label": "Main services and customer types",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "current_inquiry_to_completion_workflow",
              "label": "Current inquiry to completion workflow",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "locations_hours_and_service_areas",
              "label": "Locations hours and service areas",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_bottlenecks_and_desired_outcomes",
              "label": "Main bottlenecks and desired outcomes",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Industry requirements",
          "fields": [
            {
              "id": "maintenance_design_irrigation_tree_or_hardscape_services",
              "label": "Maintenance design irrigation tree or hardscape services",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "property_area_terrain_and_access_requirements",
              "label": "Property area terrain and access requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "service_frequency_and_seasonal_scope",
              "label": "Service frequency and seasonal scope",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "plant_material_quantities_and_disposal_scope",
              "label": "Plant material quantities and disposal scope",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "utility_marking_permits_chemical_or_irrigation_licensing",
              "label": "Utility marking permits chemical or irrigation licensing",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "weather_reschedule_and_site_safety_policy",
              "label": "Weather reschedule and site safety policy",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "water_availability_pets_and_property_restrictions",
              "label": "Water availability pets and property restrictions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "completion_photos_and_maintenance_instructions",
              "label": "Completion photos and maintenance instructions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Website and system setup",
          "fields": [
            {
              "id": "required_service_pages_and_lead_questions",
              "label": "Required service pages and lead questions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "quote_fields_and_mandatory_inspection_triggers",
              "label": "Quote fields and mandatory inspection triggers",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "scheduling_resources_capacity_and_time_zone",
              "label": "Scheduling resources capacity and time zone",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "approved_claims_pricing_and_proof_references",
              "label": "Approved claims pricing and proof references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "integrations_and_migration_requirements",
              "label": "Integrations and migration requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "sensitive_information_to_exclude",
              "label": "Sensitive information to exclude",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_approver_name_and_date",
              "label": "Business approver name and date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "outstanding_questions_before_configuration",
              "label": "Outstanding questions before configuration",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "salon-and-beauty-intake",
      "documentId": "FHQ-021",
      "title": "Salon and beauty intake",
      "group": "industry",
      "purpose": "Capture salon and beauty requirements for a complete business configuration.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Business and workflow",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "primary_contact_name_and_email",
              "label": "Primary contact name and email",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_services_and_customer_types",
              "label": "Main services and customer types",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "current_inquiry_to_completion_workflow",
              "label": "Current inquiry to completion workflow",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "locations_hours_and_service_areas",
              "label": "Locations hours and service areas",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_bottlenecks_and_desired_outcomes",
              "label": "Main bottlenecks and desired outcomes",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Industry requirements",
          "fields": [
            {
              "id": "services_duration_and_staff_specialties",
              "label": "Services duration and staff specialties",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "provider_licenses_expiration_and_verification",
              "label": "Provider licenses expiration and verification",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "consultation_patch_test_and_allergy_procedures",
              "label": "Consultation patch test and allergy procedures",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "booking_capacity_rooms_chairs_and_schedule",
              "label": "Booking capacity rooms chairs and schedule",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "minor_clients_and_guardian_authorization_policy",
              "label": "Minor clients and guardian authorization policy",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "products_and_retail_catalog",
              "label": "Products and retail catalog",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "cancellation_lateness_and_deposit_policy_references",
              "label": "Cancellation lateness and deposit policy references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "photo_consent_and_sensitive_data_restrictions",
              "label": "Photo consent and sensitive data restrictions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Website and system setup",
          "fields": [
            {
              "id": "required_service_pages_and_lead_questions",
              "label": "Required service pages and lead questions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "quote_fields_and_mandatory_inspection_triggers",
              "label": "Quote fields and mandatory inspection triggers",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "scheduling_resources_capacity_and_time_zone",
              "label": "Scheduling resources capacity and time zone",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "approved_claims_pricing_and_proof_references",
              "label": "Approved claims pricing and proof references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "integrations_and_migration_requirements",
              "label": "Integrations and migration requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "sensitive_information_to_exclude",
              "label": "Sensitive information to exclude",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_approver_name_and_date",
              "label": "Business approver name and date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "outstanding_questions_before_configuration",
              "label": "Outstanding questions before configuration",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "construction-intake",
      "documentId": "FHQ-022",
      "title": "Construction intake",
      "group": "industry",
      "purpose": "Capture construction requirements for a complete business configuration.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Business and workflow",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "primary_contact_name_and_email",
              "label": "Primary contact name and email",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_services_and_customer_types",
              "label": "Main services and customer types",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "current_inquiry_to_completion_workflow",
              "label": "Current inquiry to completion workflow",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "locations_hours_and_service_areas",
              "label": "Locations hours and service areas",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_bottlenecks_and_desired_outcomes",
              "label": "Main bottlenecks and desired outcomes",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Industry requirements",
          "fields": [
            {
              "id": "project_types_trades_and_geographic_coverage",
              "label": "Project types trades and geographic coverage",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "licenses_registrations_insurance_and_verification",
              "label": "Licenses registrations insurance and verification",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "plans_specifications_measurements_and_site_photos",
              "label": "Plans specifications measurements and site photos",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "permits_inspections_subcontractors_and_schedule",
              "label": "Permits inspections subcontractors and schedule",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "site_access_utilities_hazards_and_safety_responsibilities",
              "label": "Site access utilities hazards and safety responsibilities",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "material_allowances_selections_and_change_orders",
              "label": "Material allowances selections and change orders",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "milestone_acceptance_retainage_and_payment_terms",
              "label": "Milestone acceptance retainage and payment terms",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "warranty_lien_notices_and_dispute_terms_for_counsel",
              "label": "Warranty lien notices and dispute terms for counsel",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Website and system setup",
          "fields": [
            {
              "id": "required_service_pages_and_lead_questions",
              "label": "Required service pages and lead questions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "quote_fields_and_mandatory_inspection_triggers",
              "label": "Quote fields and mandatory inspection triggers",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "scheduling_resources_capacity_and_time_zone",
              "label": "Scheduling resources capacity and time zone",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "approved_claims_pricing_and_proof_references",
              "label": "Approved claims pricing and proof references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "integrations_and_migration_requirements",
              "label": "Integrations and migration requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "sensitive_information_to_exclude",
              "label": "Sensitive information to exclude",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_approver_name_and_date",
              "label": "Business approver name and date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "outstanding_questions_before_configuration",
              "label": "Outstanding questions before configuration",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "home-services-intake",
      "documentId": "FHQ-023",
      "title": "Home services intake",
      "group": "industry",
      "purpose": "Capture home services requirements for a complete business configuration.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Business and workflow",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "primary_contact_name_and_email",
              "label": "Primary contact name and email",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_services_and_customer_types",
              "label": "Main services and customer types",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "current_inquiry_to_completion_workflow",
              "label": "Current inquiry to completion workflow",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "locations_hours_and_service_areas",
              "label": "Locations hours and service areas",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_bottlenecks_and_desired_outcomes",
              "label": "Main bottlenecks and desired outcomes",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Industry requirements",
          "fields": [
            {
              "id": "trades_offered_and_excluded_work",
              "label": "Trades offered and excluded work",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "licenses_permits_insurance_and_verification",
              "label": "Licenses permits insurance and verification",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "property_type_measurements_photos_and_job_requirements",
              "label": "Property type measurements photos and job requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "access_pets_parking_and_site_hazards",
              "label": "Access pets parking and site hazards",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "emergency_after_hours_and_travel_coverage",
              "label": "Emergency after-hours and travel coverage",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "labor_materials_minimum_charges_and_estimate_limits",
              "label": "Labor materials minimum charges and estimate limits",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_supplied_materials_and_warranty_policy",
              "label": "Customer supplied materials and warranty policy",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "completion_evidence_cleanup_and_customer_acceptance",
              "label": "Completion evidence cleanup and customer acceptance",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Website and system setup",
          "fields": [
            {
              "id": "required_service_pages_and_lead_questions",
              "label": "Required service pages and lead questions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "quote_fields_and_mandatory_inspection_triggers",
              "label": "Quote fields and mandatory inspection triggers",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "scheduling_resources_capacity_and_time_zone",
              "label": "Scheduling resources capacity and time zone",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "approved_claims_pricing_and_proof_references",
              "label": "Approved claims pricing and proof references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "integrations_and_migration_requirements",
              "label": "Integrations and migration requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "sensitive_information_to_exclude",
              "label": "Sensitive information to exclude",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_approver_name_and_date",
              "label": "Business approver name and date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "outstanding_questions_before_configuration",
              "label": "Outstanding questions before configuration",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "general-business-intake",
      "documentId": "FHQ-024",
      "title": "General business intake",
      "group": "industry",
      "purpose": "Capture general business requirements for a complete business configuration.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Business and workflow",
          "fields": [
            {
              "id": "business_name",
              "label": "Business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "primary_contact_name_and_email",
              "label": "Primary contact name and email",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_services_and_customer_types",
              "label": "Main services and customer types",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "current_inquiry_to_completion_workflow",
              "label": "Current inquiry to completion workflow",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "locations_hours_and_service_areas",
              "label": "Locations hours and service areas",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "main_bottlenecks_and_desired_outcomes",
              "label": "Main bottlenecks and desired outcomes",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Industry requirements",
          "fields": [
            {
              "id": "products_services_and_excluded_activities",
              "label": "Products services and excluded activities",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "target_customers_and_service_territory",
              "label": "Target customers and service territory",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "licenses_insurance_or_industry_restrictions",
              "label": "Licenses insurance or industry restrictions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "quote_inputs_quantities_scope_and_pricing_rules",
              "label": "Quote inputs quantities scope and pricing rules",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "scheduling_capacity_staffing_and_delivery_method",
              "label": "Scheduling capacity staffing and delivery method",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_information_needed_and_data_to_avoid",
              "label": "Customer information needed and data to avoid",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "cancellation_returns_warranty_and_support_policies",
              "label": "Cancellation returns warranty and support policies",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "order_acceptance_fulfillment_and_handover_requirements",
              "label": "Order acceptance fulfillment and handover requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Website and system setup",
          "fields": [
            {
              "id": "required_service_pages_and_lead_questions",
              "label": "Required service pages and lead questions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "quote_fields_and_mandatory_inspection_triggers",
              "label": "Quote fields and mandatory inspection triggers",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "scheduling_resources_capacity_and_time_zone",
              "label": "Scheduling resources capacity and time zone",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "approved_claims_pricing_and_proof_references",
              "label": "Approved claims pricing and proof references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "integrations_and_migration_requirements",
              "label": "Integrations and migration requirements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "sensitive_information_to_exclude",
              "label": "Sensitive information to exclude",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_approver_name_and_date",
              "label": "Business approver name and date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "outstanding_questions_before_configuration",
              "label": "Outstanding questions before configuration",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "sales-representative-application",
      "documentId": "FHQ-025",
      "title": "Sales representative application",
      "group": "company",
      "purpose": "Evaluate experience and suitability without collecting protected tax identifiers.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Record and requirements",
          "fields": [
            {
              "id": "applicant_name",
              "label": "Applicant name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "email_and_phone",
              "label": "Email and phone",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "location_and_service_area",
              "label": "Location and service area",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "relevant_sales_experience",
              "label": "Relevant sales experience",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "industries_served",
              "label": "Industries served",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "availability_and_proposed_engagement",
              "label": "Availability and proposed engagement",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "references_with_permission_to_contact",
              "label": "References with permission to contact",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Review and completion",
          "fields": [
            {
              "id": "potential_conflicts_of_interest",
              "label": "Potential conflicts of interest",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "tools_and_training_needed",
              "label": "Tools and training needed",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "authorization_limits_understood",
              "label": "Authorization limits understood",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "accuracy_acknowledgment",
              "label": "Accuracy acknowledgment",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "applicant_signature_and_date",
              "label": "Applicant signature and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "reviewer_and_decision",
              "label": "Reviewer and decision",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "independent-contractor-onboarding",
      "documentId": "FHQ-026",
      "title": "Independent contractor onboarding",
      "group": "company",
      "purpose": "Complete operational onboarding after worker classification review.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Record and requirements",
          "fields": [
            {
              "id": "contractor_legal_business_name",
              "label": "Contractor legal business name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "contact_email_phone_and_mailing_address",
              "label": "Contact email phone and mailing address",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_entity_type_and_state",
              "label": "Business entity type and state",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "scope_and_statement_of_work_reference",
              "label": "Scope and statement of work reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "classification_review_reference",
              "label": "Classification review reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "official_w_9_secure_submission_status",
              "label": "Official W-9 secure submission status",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "agreement_and_compensation_addendum_versions",
              "label": "Agreement and compensation addendum versions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Review and completion",
          "fields": [
            {
              "id": "insurance_requirements_and_evidence",
              "label": "Insurance requirements and evidence",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "access_requested_and_least_privilege_roles",
              "label": "Access requested and least privilege roles",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "training_and_policy_acknowledgments",
              "label": "Training and policy acknowledgments",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "payment_method_without_account_secrets",
              "label": "Payment method without account secrets",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "emergency_business_contact",
              "label": "Emergency business contact",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "start_date_and_review_owner",
              "label": "Start date and review owner",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "contractor_signature_and_date",
              "label": "Contractor signature and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "contractor-agreement",
      "documentId": "FHQ-027",
      "title": "Contractor agreement",
      "group": "company",
      "purpose": "Prepare the engagement schedule for attorney review; a title alone does not establish contractor status.",
      "version": "2026-12-02.1",
      "legalReview": true,
      "sections": [
        {
          "title": "Record and requirements",
          "fields": [
            {
              "id": "company_and_contractor_legal_parties",
              "label": "Company and contractor legal parties",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "services_deliverables_and_acceptance_standards",
              "label": "Services deliverables and acceptance standards",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "term_project_dates_and_termination_notice",
              "label": "Term project dates and termination notice",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "compensation_addendum_reference",
              "label": "Compensation addendum reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "expense_preapproval_and_invoicing_process",
              "label": "Expense preapproval and invoicing process",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "independent_methods_tools_and_substitution_terms_for_counsel",
              "label": "Independent methods tools and substitution terms for counsel",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "conflicts_confidentiality_and_data_handling",
              "label": "Conflicts confidentiality and data handling",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "intellectual_property_ownership_and_licenses",
              "label": "Intellectual property ownership and licenses",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Review and completion",
          "fields": [
            {
              "id": "no_authority_to_bind_company_or_change_pricing",
              "label": "No authority to bind company or change pricing",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "insurance_licensing_and_compliance_responsibilities",
              "label": "Insurance licensing and compliance responsibilities",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "transition_return_of_property_and_access_removal",
              "label": "Transition return of property and access removal",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "liability_dispute_and_governing_law_terms_for_counsel",
              "label": "Liability dispute and governing law terms for counsel",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "classification_and_attorney_approval_references",
              "label": "Classification and attorney approval references",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "company_signature_name_role_and_date",
              "label": "Company signature name role and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "contractor_signature_name_role_and_date",
              "label": "Contractor signature name role and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "commission-compensation-agreement",
      "documentId": "FHQ-028",
      "title": "Commission compensation agreement",
      "group": "company",
      "purpose": "Record the approved weekly compensation policy precisely before calculating any payout.",
      "version": "2026-12-02.1",
      "legalReview": true,
      "sections": [
        {
          "title": "Record and requirements",
          "fields": [
            {
              "id": "company_and_representative_legal_names",
              "label": "Company and representative legal names",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "policy_revision_and_effective_date",
              "label": "Policy revision and effective date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "eligible_products_and_assigned_accounts",
              "label": "Eligible products and assigned accounts",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "attribution_rules_and_dispute_process",
              "label": "Attribution rules and dispute process",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "setup_commission_rate_and_eligible_basis",
              "label": "Setup commission rate and eligible basis",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "recurring_commission_rate_basis_and_duration",
              "label": "Recurring commission rate basis and duration",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "upsell_commission_rate_and_attribution",
              "label": "Upsell commission rate and attribution",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "excluded_taxes_fees_refunds_and_chargebacks",
              "label": "Excluded taxes fees refunds and chargebacks",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Review and completion",
          "fields": [
            {
              "id": "when_commission_is_earned_and_when_payable",
              "label": "When commission is earned and when payable",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "week_start_end_cutoff_and_time_zone",
              "label": "Week start end cutoff and time zone",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "payout_weekday_and_method",
              "label": "Payout weekday and method",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "adjustments_reversals_and_dispute_review",
              "label": "Adjustments reversals and dispute review",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "termination_and_trailing_commission_terms",
              "label": "Termination and trailing commission terms",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "owner_approved_rate_schedule_reference",
              "label": "Owner approved rate schedule reference",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "attorney_classification_review_reference",
              "label": "Attorney classification review reference",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "company_and_representative_signatures_and_dates",
              "label": "Company and representative signatures and dates",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "confidentiality-agreement",
      "documentId": "FHQ-029",
      "title": "Confidentiality agreement",
      "group": "company",
      "purpose": "Define permitted use and protection of confidential information for attorney review.",
      "version": "2026-12-02.1",
      "legalReview": true,
      "sections": [
        {
          "title": "Record and requirements",
          "fields": [
            {
              "id": "disclosing_and_receiving_parties",
              "label": "Disclosing and receiving parties",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "confidential_information_and_exclusions",
              "label": "Confidential information and exclusions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "permitted_business_purpose",
              "label": "Permitted business purpose",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "authorized_users_and_access_limits",
              "label": "Authorized users and access limits",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "security_standards_and_secure_channels",
              "label": "Security standards and secure channels",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "disclosure_required_by_law_procedure",
              "label": "Disclosure required by law procedure",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "incident_reporting_contact_and_timing",
              "label": "Incident reporting contact and timing",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Review and completion",
          "fields": [
            {
              "id": "return_deletion_backups_and_legal_hold_duties",
              "label": "Return deletion backups and legal hold duties",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "term_and_survival_period_for_counsel",
              "label": "Term and survival period for counsel",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "no_transfer_of_intellectual_property_ownership",
              "label": "No transfer of intellectual property ownership",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "protected_reporting_and_legal_rights_exceptions",
              "label": "Protected reporting and legal rights exceptions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "remedies_and_dispute_terms_for_counsel",
              "label": "Remedies and dispute terms for counsel",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "attorney_approval_and_revision",
              "label": "Attorney approval and revision",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "party_signatures_names_roles_and_dates",
              "label": "Party signatures names roles and dates",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "non-solicitation-agreement",
      "documentId": "FHQ-030",
      "title": "Non-solicitation agreement",
      "group": "company",
      "purpose": "Prepare a narrowly defined restriction only if counsel finds it applicable and enforceable.",
      "version": "2026-12-02.1",
      "legalReview": true,
      "sections": [
        {
          "title": "Record and requirements",
          "fields": [
            {
              "id": "company_and_contractor_parties",
              "label": "Company and contractor parties",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "legitimate_interest_to_be_protected",
              "label": "Legitimate interest to be protected",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "specific_relationships_covered",
              "label": "Specific relationships covered",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "restricted_conduct_and_exclusions",
              "label": "Restricted conduct and exclusions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "duration_territory_and_scope_for_counsel",
              "label": "Duration territory and scope for counsel",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "pre_existing_relationships_excluded",
              "label": "Pre-existing relationships excluded",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "general_advertising_and_unsolicited_business_exceptions",
              "label": "General advertising and unsolicited business exceptions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Review and completion",
          "fields": [
            {
              "id": "consideration_for_proposed_restriction",
              "label": "Consideration for proposed restriction",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "protected_legal_activities_and_reporting_rights",
              "label": "Protected legal activities and reporting rights",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "interaction_with_other_agreements",
              "label": "Interaction with other agreements",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "remedies_severability_and_governing_law_for_counsel",
              "label": "Remedies severability and governing law for counsel",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "attorney_enforceability_review_reference",
              "label": "Attorney enforceability review reference",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "decision_to_use_revise_or_omit",
              "label": "Decision to use revise or omit",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "party_signatures_names_roles_and_dates",
              "label": "Party signatures names roles and dates",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "w-9-submission-checklist",
      "documentId": "FHQ-031",
      "title": "W-9 submission checklist",
      "group": "company",
      "purpose": "Track receipt of the official IRS form without reproducing it or collecting a TIN here.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Record and requirements",
          "fields": [
            {
              "id": "contractor_legal_name",
              "label": "Contractor legal name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "owner_responsible_for_secure_collection",
              "label": "Owner responsible for secure collection",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "official_irs_form_revision_and_source",
              "label": "Official IRS form revision and source",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "secure_delivery_method_approved",
              "label": "Secure delivery method approved",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "identity_and_form_completeness_review_completed",
              "label": "Identity and form completeness review completed",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "tax_classification_reviewed_by_authorized_finance_staff",
              "label": "Tax classification reviewed by authorized finance staff",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Review and completion",
          "fields": [
            {
              "id": "backup_withholding_review_status",
              "label": "Backup withholding review status",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "secure_storage_record_reference_only",
              "label": "Secure storage record reference only",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "access_restrictions_and_retention_schedule",
              "label": "Access restrictions and retention schedule",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "1099_reporting_year_and_payment_method_review",
              "label": "1099 reporting year and payment method review",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "missing_items_and_follow_up_owner",
              "label": "Missing items and follow-up owner",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "reviewer_name_and_date",
              "label": "Reviewer name and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "weekly-commission-statement",
      "documentId": "FHQ-032",
      "title": "Weekly commission statement",
      "group": "company",
      "purpose": "Reconcile eligible settled receipts to the signed policy; this statement does not issue payments.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Record and requirements",
          "fields": [
            {
              "id": "representative_name_and_account_reference",
              "label": "Representative name and account reference",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "policy_version",
              "label": "Policy version",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "week_start_end_and_time_zone",
              "label": "Week start end and time zone",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_invoice_and_verified_receipt_references",
              "label": "Customer invoice and verified receipt references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "payment_settled_date_and_currency",
              "label": "Payment settled date and currency",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "gross_receipts_for_each_eligible_transaction",
              "label": "Gross receipts for each eligible transaction",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "excluded_tax_fees_refunds_and_other_adjustments",
              "label": "Excluded tax fees refunds and other adjustments",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "eligible_net_basis_per_transaction",
              "label": "Eligible net basis per transaction",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Review and completion",
          "fields": [
            {
              "id": "approved_rate_per_transaction",
              "label": "Approved rate per transaction",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "earned_commission_rounded_per_policy",
              "label": "Earned commission rounded per policy",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "prior_unpaid_balance",
              "label": "Prior unpaid balance",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "prior_reversals_and_dispute_references",
              "label": "Prior reversals and dispute references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "total_approved_amount_due",
              "label": "Total approved amount due",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "owner_approval_and_date",
              "label": "Owner approval and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "check_or_transfer_reference_after_separate_payment",
              "label": "Check or transfer reference after separate payment",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "representative_acknowledgment_and_date",
              "label": "Representative acknowledgment and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "check-payment-acknowledgment",
      "documentId": "FHQ-033",
      "title": "Check payment acknowledgment",
      "group": "company",
      "purpose": "Record receipt of a specific check without waiving statutory rights or unresolved claims.",
      "version": "2026-12-02.1",
      "legalReview": true,
      "sections": [
        {
          "title": "Record and requirements",
          "fields": [
            {
              "id": "payee_legal_name",
              "label": "Payee legal name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "payer_legal_name",
              "label": "Payer legal name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "check_number",
              "label": "Check number",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "check_issue_date",
              "label": "Check issue date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "amount_and_currency",
              "label": "Amount and currency",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "commission_period_or_obligation_covered",
              "label": "Commission period or obligation covered",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "statement_and_policy_references",
              "label": "Statement and policy references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Review and completion",
          "fields": [
            {
              "id": "delivery_date_and_method",
              "label": "Delivery date and method",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "received_by_and_identity_verification_method",
              "label": "Received by and identity verification method",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "unresolved_discrepancies",
              "label": "Unresolved discrepancies",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "receipt_acknowledgment_only_and_no_clearing_guarantee",
              "label": "Receipt acknowledgment only and no clearing guarantee",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "payee_signature_and_date",
              "label": "Payee signature and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "company_witness_name_and_date",
              "label": "Company witness name and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "expense-reimbursement-request",
      "documentId": "FHQ-034",
      "title": "Expense reimbursement request",
      "group": "company",
      "purpose": "Submit actual business expenses with receipts for owner review.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Record and requirements",
          "fields": [
            {
              "id": "requester_name",
              "label": "Requester name",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_purpose_and_project",
              "label": "Business purpose and project",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "expense_date_and_vendor",
              "label": "Expense date and vendor",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "description_and_category",
              "label": "Description and category",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "amount_currency_and_tax",
              "label": "Amount currency and tax",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "preapproval_reference",
              "label": "Preapproval reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "receipt_secure_storage_reference",
              "label": "Receipt secure storage reference",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Review and completion",
          "fields": [
            {
              "id": "mileage_log_if_applicable",
              "label": "Mileage log if applicable",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "personal_portion_excluded",
              "label": "Personal portion excluded",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "other_reimbursement_received",
              "label": "Other reimbursement received",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "requested_total_and_calculation",
              "label": "Requested total and calculation",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "requester_certification_and_signature",
              "label": "Requester certification and signature",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "reviewer_decision_and_approved_amount",
              "label": "Reviewer decision and approved amount",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "payment_reference_and_date",
              "label": "Payment reference and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "tax-reserve-worksheet",
      "documentId": "FHQ-035",
      "title": "Tax reserve worksheet",
      "group": "company",
      "purpose": "Estimate a cash reserve using CPA-approved inputs; the result is not a tax liability calculation.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Record and requirements",
          "fields": [
            {
              "id": "entity_and_tax_year",
              "label": "Entity and tax year",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "period_start_and_end",
              "label": "Period start and end",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "book_income_source_and_cash_or_accrual_basis",
              "label": "Book income source and cash or accrual basis",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "gross_receipts_and_excluded_sales_taxes",
              "label": "Gross receipts and excluded sales taxes",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "deductible_expenses_reviewed_by_cpa",
              "label": "Deductible expenses reviewed by CPA",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "net_amount_used_as_reserve_basis",
              "label": "Net amount used as reserve basis",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "cpa_approved_reserve_percentage_and_date",
              "label": "CPA approved reserve percentage and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "estimated_reserve_target_and_calculation",
              "label": "Estimated reserve target and calculation",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Review and completion",
          "fields": [
            {
              "id": "opening_reserve_balance",
              "label": "Opening reserve balance",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "transfers_into_reserve",
              "label": "Transfers into reserve",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "tax_payments_made_from_reserve",
              "label": "Tax payments made from reserve",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "ending_reserve_balance",
              "label": "Ending reserve balance",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "gap_to_target_and_planned_transfer",
              "label": "Gap to target and planned transfer",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "estimated_tax_due_dates_from_cpa",
              "label": "Estimated tax due dates from CPA",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "cpa_reviewer_and_assumptions",
              "label": "CPA reviewer and assumptions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "owner_review_date",
              "label": "Owner review date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "customer-complaint-report",
      "documentId": "FHQ-036",
      "title": "Customer complaint report",
      "group": "company",
      "purpose": "Record the complaint and corrective action without unnecessary personal information.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Record and requirements",
          "fields": [
            {
              "id": "customer_or_account_reference",
              "label": "Customer or account reference",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "reporter_name_and_role",
              "label": "Reporter name and role",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "received_date_time_and_channel",
              "label": "Received date time and channel",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "complaint_description_in_customer_words",
              "label": "Complaint description in customer words",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "affected_service_invoice_and_release_references",
              "label": "Affected service invoice and release references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "immediate_impact_and_severity",
              "label": "Immediate impact and severity",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "safety_privacy_or_legal_escalation_needed",
              "label": "Safety privacy or legal escalation needed",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Review and completion",
          "fields": [
            {
              "id": "evidence_secure_storage_references",
              "label": "Evidence secure storage references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "owner_assigned_and_response_deadline",
              "label": "Owner assigned and response deadline",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "proposed_corrective_action_subject_to_approval",
              "label": "Proposed corrective action subject to approval",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_communications_and_dates",
              "label": "Customer communications and dates",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "resolution_and_customer_response",
              "label": "Resolution and customer response",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "root_cause_and_prevention",
              "label": "Root cause and prevention",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "reviewer_closure_decision_and_date",
              "label": "Reviewer closure decision and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "security-incident-report",
      "documentId": "FHQ-037",
      "title": "Security incident report",
      "group": "company",
      "purpose": "Escalate a suspected incident promptly and preserve evidence for qualified review.",
      "version": "2026-12-02.1",
      "legalReview": false,
      "sections": [
        {
          "title": "Record and requirements",
          "fields": [
            {
              "id": "reporter_name_and_secure_callback",
              "label": "Reporter name and secure callback",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "discovery_date_time_and_time_zone",
              "label": "Discovery date time and time zone",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "incident_description_and_affected_systems",
              "label": "Incident description and affected systems",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "tenant_or_account_references_without_secrets",
              "label": "Tenant or account references without secrets",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "known_versus_suspected_data_affected",
              "label": "Known versus suspected data affected",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "containment_already_taken_and_by_whom",
              "label": "Containment already taken and by whom",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "evidence_preservation_locations_and_access",
              "label": "Evidence preservation locations and access",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "business_impact_and_ongoing_exposure",
              "label": "Business impact and ongoing exposure",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Review and completion",
          "fields": [
            {
              "id": "incident_lead_and_legal_security_contacts",
              "label": "Incident lead and legal security contacts",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "notification_law_and_contract_review_owner",
              "label": "Notification law and contract review owner",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "notifications_approved_and_sent_references",
              "label": "Notifications approved and sent references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "recovery_validation_and_restored_access",
              "label": "Recovery validation and restored access",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "root_cause_and_preventive_actions",
              "label": "Root cause and preventive actions",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "closure_decision_and_residual_risks",
              "label": "Closure decision and residual risks",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "reviewer_name_and_date",
              "label": "Reviewer name and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    },
    {
      "id": "contractor-termination-and-offboarding",
      "documentId": "FHQ-038",
      "title": "Contractor termination and offboarding",
      "group": "company",
      "purpose": "Close access and reconcile obligations under the signed agreement.",
      "version": "2026-12-02.1",
      "legalReview": true,
      "sections": [
        {
          "title": "Record and requirements",
          "fields": [
            {
              "id": "contractor_name_and_account_reference",
              "label": "Contractor name and account reference",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "agreement_and_compensation_policy_versions",
              "label": "Agreement and compensation policy versions",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "notice_date_and_effective_termination_date",
              "label": "Notice date and effective termination date",
              "required": true,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "authorized_company_decision_maker",
              "label": "Authorized company decision maker",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "active_customer_work_and_handover_owner",
              "label": "Active customer work and handover owner",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "earned_unpaid_commission_review",
              "label": "Earned unpaid commission review",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "trailing_commission_and_disputes_review",
              "label": "Trailing commission and disputes review",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "equipment_assets_and_records_returned",
              "label": "Equipment assets and records returned",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        },
        {
          "title": "Review and completion",
          "fields": [
            {
              "id": "accounts_sessions_tokens_and_integrations_revoked",
              "label": "Accounts sessions tokens and integrations revoked",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "confidential_data_return_deletion_and_legal_hold_review",
              "label": "Confidential data return deletion and legal hold review",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "final_statement_and_payment_references",
              "label": "Final statement and payment references",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "customer_communication_authorization",
              "label": "Customer communication authorization",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "exceptions_and_responsible_owner",
              "label": "Exceptions and responsible owner",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "company_reviewer_signature_and_date",
              "label": "Company reviewer signature and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            },
            {
              "id": "contractor_receipt_acknowledgment_and_date",
              "label": "Contractor receipt acknowledgment and date",
              "required": false,
              "maxLength": 1500,
              "type": "textarea"
            }
          ]
        }
      ]
    }
  ]
};

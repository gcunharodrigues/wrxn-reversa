# Gherkin scenario template for parity_tests/.
# Each file must cover one critical flow identified in the process_flows of the legacy system.
# Adapt the criteria to the target paradigm according to `parity_specs.md`.

# language: en
# spec-id: PT-001
# rastreabilidade:
#   process_flows: <ref to the flow in _reversa_sdd>
#   target_architecture: <ref to the component in target_architecture.md>
#   paradigma_alvo: <from paradigm_decision.md>

Feature: <Flow name>
  As <actor>
  I want <action>
  So that <goal>

  # General parity criterion applied to this scenario.
  # When the target paradigm is event-driven, express the eventual consistency tolerance here.
  @paridade @critico
  Scenario: <description>
    Given <observable precondition>
    And <secondary precondition>
    When <action executed through API / command / input event>
    Then <observable effect in the new system>
    And <observable effect persists after <propagation window>>

  # Specific scenario to validate idempotency (event-driven, safe retry).
  @paridade @idempotencia
  Scenario: Reprocessing does not duplicate the effect
    Given <precondition>
    When <action> is processed once
    And <action> is redelivered by retry
    Then the observable effect is identical to that of the first delivery

  # Specific scenario to validate ordering in an event-driven paradigm.
  @paridade @ordem
  Scenario: Event order is respected per key
    Given <partition key>
    When <event A> is published before <event B> with the same key
    Then <observable effect> reflects the order A → B

  # Use this example only for a screen that saves per field on losing focus.
  @paridade @paridade-interacao
  Scenario: Valid field is saved on losing focus
    Given I changed the field with a valid value
    When I move the focus to another field
    Then the success feedback appears next to the field
    And the value persists after reopening the screen without clicking Save

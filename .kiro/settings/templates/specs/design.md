# Design Document

## Overview

<What is being built and the one-paragraph technical shape of it.>

## Boundary Commitments

- **Owns**: <Responsibility this spec owns.>
- **Does not own**: <Responsibility deliberately left elsewhere.>

## Out of Boundary

- <Behavior or subsystem this design explicitly does not change.>

## Allowed Dependencies

- <Existing module, package, or service this design may rely on, and the direction of the dependency.>

## Revalidation Triggers

- <Change that would invalidate this design and require re-review.>

## Architecture

### Architecture Pattern & Boundary Map

<Pattern used, and a component/flow map. Include a diagram when the flow is non-trivial.>

## Components and Interfaces

### <ComponentName>

- **Responsibility**: <Single responsibility.>
- **Interface**: <Inputs, outputs, contracts, types.>
- **Location**: <file path>

## Data Models

<Only when the design introduces persistent or shared data shapes.>

## Error Handling

<Failure modes and how each is surfaced or recovered.>

## Testing Strategy

- **Unit**: <What is verified and why it matters.>
- **Integration**: <Cross-component behavior verified.>
- **Manual / Visual**: <Human-observable checks that automation does not cover.>

## File Structure Plan

| File | Action | Responsibility |
| ---- | ------ | -------------- |
| `<path>` | create / modify / delete | <Single responsibility.> |

## Requirements Traceability

| Requirement | Component / Decision |
| ----------- | -------------------- |
| 1.1 | <Component or decision that satisfies it.> |

## Risks and Mitigations

| Risk | Impact | Mitigation |
| ---- | ------ | ---------- |
| <risk> | <impact> | <mitigation> |

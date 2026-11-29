# Campus Lost & Found — Class Diagram

The diagram below shows the domain model persisted in SQLite. The backend services are
implemented as functional modules (`matching.py`, `notification.py`, `image.py`,
`serializers.py`), so they are intentionally not represented as classes.

Fields marked with `-` contain sensitive data that the API only exposes to the owner,
claimant or an administrator.

```mermaid
classDiagram
    direction LR

    class Role {
        <<enumeration>>
        student
        faculty
        admin
    }

    class ItemStatus {
        <<enumeration>>
        pending
        approved
        rejected
        claimed
        recovered
    }

    class ClaimStatus {
        <<enumeration>>
        pending
        approved
        rejected
    }

    class MatchStatus {
        <<enumeration>>
        suggested
        dismissed
        confirmed
    }

    class User {
        +int id
        +str full_name
        +str email
        +str firebase_uid
        -str hashed_password
        +str department
        +Role role
        +bool is_active
        +datetime created_at
        +str initials
    }

    class LostItem {
        +int id
        +int user_id
        +str item_name
        +str category
        +str description
        -str identifying_details
        +str image_path
        +str lost_location
        +date lost_date
        +ItemStatus status
        +datetime created_at
        +datetime updated_at
    }

    class FoundItem {
        +int id
        +int user_id
        +str item_name
        +str category
        +str description
        -str identifying_details
        +str image_path
        +str found_location
        +date found_date
        +ItemStatus status
        +datetime created_at
        +datetime updated_at
    }

    class Claim {
        +int id
        +int found_item_id
        +int claimant_id
        -str proof_description
        +ClaimStatus status
        +str admin_remarks
        +int reviewed_by
        +datetime created_at
        +datetime updated_at
    }

    class Notification {
        +int id
        +int user_id
        +str title
        +str message
        +bool is_read
        +datetime created_at
    }

    class ItemMatch {
        +int id
        +int lost_item_id
        +int found_item_id
        +float similarity_score
        +MatchStatus status
        +datetime created_at
    }

    User "1" --> "0..*" LostItem : owns
    User "1" --> "0..*" FoundItem : reports
    User "1" --> "0..*" Claim : submits
    User "0..1" --> "0..*" Claim : reviews
    User "1" --> "0..*" Notification : receives

    FoundItem "1" --> "0..*" Claim : receives
    LostItem "1" --> "0..*" ItemMatch : lost side
    FoundItem "1" --> "0..*" ItemMatch : found side

    User ..> Role
    LostItem ..> ItemStatus
    FoundItem ..> ItemStatus
    Claim ..> ClaimStatus
    ItemMatch ..> MatchStatus

    note for User "email and firebase_uid are unique\nhashed_password stores an unusable sentinel"
    note for Claim "unique (found_item_id, claimant_id)\nreviewer FK: ON DELETE SET NULL"
    note for ItemMatch "unique (lost_item_id, found_item_id)\nsimilarity score is 0.0 to 1.0"
```

## Relationships

| Relationship | Cardinality | Meaning |
| --- | --- | --- |
| `User` → `LostItem` | 1 → 0..* | A user can own many lost reports. |
| `User` → `FoundItem` | 1 → 0..* | A user can report many found items. |
| `User` → `Claim` | 1 → 0..* | A user can submit many ownership claims. |
| `User` → `Claim` (reviewer) | 0..1 → 0..* | An administrator may review many claims; `reviewed_by` is nullable. |
| `User` → `Notification` | 1 → 0..* | A user receives many in-app notifications. |
| `FoundItem` → `Claim` | 1 → 0..* | A found item can receive multiple claims, but only one per claimant. |
| `LostItem` → `ItemMatch` | 1 → 0..* | A lost report can have many potential matches. |
| `FoundItem` → `ItemMatch` | 1 → 0..* | A found report can have many potential matches. |

## Constraints and business rules

- `users.email` is unique and indexed.
- `users.firebase_uid` is unique and indexed; it links a Google/Firebase identity to the local account.
- `claims` has a unique constraint on `(found_item_id, claimant_id)` — one claim per user per found item.
- `item_matches` has a unique constraint on `(lost_item_id, found_item_id)` — no duplicate pairs.
- Deleting a user cascades to their reports, claims and notifications.
- Deleting a report cascades to its claims and matches.
- Deleting a reviewer sets `claims.reviewed_by` to `NULL` rather than deleting the claim.
- `Claim.status` starts as `pending`; approval changes the found item to `claimed`.
- A separate administrator action changes a found item from `claimed` to `recovered`.
- New reports and edits are `pending` while moderation is enabled.
- Public serializers omit `identifying_details` and `proof_description`.

## Enum values

| Enum | Values |
| --- | --- |
| `Role` | `student`, `faculty`, `admin` |
| `ItemStatus` | `pending`, `approved`, `rejected`, `claimed`, `recovered` |
| `ClaimStatus` | `pending`, `approved`, `rejected` |
| `MatchStatus` | `suggested`, `dismissed`, `confirmed` |

## Source files

- `backend/app/models/user.py`
- `backend/app/models/lost_item.py`
- `backend/app/models/found_item.py`
- `backend/app/models/claim.py`
- `backend/app/models/notification.py`
- `backend/app/models/item_match.py`
- `backend/app/models/enums.py`

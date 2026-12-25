# Entity relationship diagram

![ERD](erd.svg)

The same diagram as text (GitHub renders it):

```mermaid
erDiagram
    User ||--o{ Order : places
    Order ||--|{ OrderItem : contains
    MenuItem ||--o{ OrderItem : "appears in"
    Category ||--o{ MenuItem : groups

    User {
        int id PK
        string name
        string email UK
        string passwordHash
        enum role
        datetime createdAt
    }
    Category {
        int id PK
        string name UK
    }
    MenuItem {
        int id PK
        string name
        string description
        decimal price
        boolean isAvailable
        int categoryId FK
    }
    Order {
        int id PK
        int userId FK
        enum status
        decimal total
        datetime createdAt
    }
    OrderItem {
        int id PK
        int orderId FK
        int menuItemId FK
        int quantity
        decimal unitPrice
    }
```

- 1-N: User to Order, Order to OrderItem, Category to MenuItem, MenuItem to OrderItem.
- N-N: Order and MenuItem, through OrderItem (which also holds `quantity` and `unitPrice`).
- Deleting a category or menu item that is in use is blocked (`Restrict`). Deleting an order deletes its order items (`Cascade`).

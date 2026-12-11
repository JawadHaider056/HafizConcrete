BEGIN;

CREATE TABLE alembic_version (
    version_num VARCHAR(32) NOT NULL, 
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);

-- Running upgrade  -> 0001

CREATE TABLE activity_logs (
    id SERIAL NOT NULL, 
    admin_username VARCHAR(64) NOT NULL, 
    action VARCHAR(60) NOT NULL, 
    entity VARCHAR(40), 
    entity_id VARCHAR(40), 
    details TEXT, 
    ip VARCHAR(64), 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id)
);

CREATE INDEX ix_activity_logs_action ON activity_logs (action);

CREATE INDEX ix_activity_logs_admin_username ON activity_logs (admin_username);

CREATE INDEX ix_activity_logs_created_at ON activity_logs (created_at);

CREATE TABLE admin_users (
    id SERIAL NOT NULL, 
    username VARCHAR(64) NOT NULL, 
    password_hash VARCHAR(255) NOT NULL, 
    is_active BOOLEAN NOT NULL, 
    token_version INTEGER NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    last_login_at TIMESTAMP WITH TIME ZONE, 
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX ix_admin_users_username ON admin_users (username);

CREATE TABLE customers (
    id SERIAL NOT NULL, 
    name VARCHAR(120) NOT NULL, 
    phone VARCHAR(32) NOT NULL, 
    whatsapp VARCHAR(32), 
    address TEXT, 
    notes TEXT, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    archived_at TIMESTAMP WITH TIME ZONE, 
    PRIMARY KEY (id)
);

CREATE INDEX ix_customers_name ON customers (name);

CREATE INDEX ix_customers_phone ON customers (phone);

CREATE TABLE inquiries (
    id SERIAL NOT NULL, 
    name VARCHAR(120) NOT NULL, 
    phone VARCHAR(32), 
    email VARCHAR(160), 
    message TEXT NOT NULL, 
    is_read BOOLEAN NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id)
);

CREATE TABLE products (
    id SERIAL NOT NULL, 
    category VARCHAR(10) NOT NULL, 
    size_label VARCHAR(64) NOT NULL, 
    group_label VARCHAR(32), 
    sort_order INTEGER NOT NULL, 
    physical_qty INTEGER NOT NULL, 
    reserved_qty INTEGER NOT NULL, 
    unit_price NUMERIC(14, 2), 
    low_threshold INTEGER, 
    critical_threshold INTEGER, 
    is_active BOOLEAN NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    CONSTRAINT ck_physical_nonneg CHECK (physical_qty >= 0), 
    CONSTRAINT ck_reserved_le_physical CHECK (reserved_qty <= physical_qty), 
    CONSTRAINT ck_reserved_nonneg CHECK (reserved_qty >= 0), 
    CONSTRAINT uq_product_category_size UNIQUE (category, size_label)
);

CREATE INDEX ix_products_category ON products (category);

CREATE TABLE settings (
    key VARCHAR(64) NOT NULL, 
    value TEXT NOT NULL, 
    PRIMARY KEY (key)
);

CREATE TABLE orders (
    id SERIAL NOT NULL, 
    ref VARCHAR(24) NOT NULL, 
    customer_id INTEGER NOT NULL, 
    product_id INTEGER NOT NULL, 
    quantity INTEGER NOT NULL, 
    status VARCHAR(20) NOT NULL, 
    delivery_address TEXT, 
    notes TEXT, 
    admin_remarks TEXT, 
    cancel_reason TEXT, 
    unit_price NUMERIC(14, 2), 
    total_amount NUMERIC(14, 2), 
    stock_reserved BOOLEAN NOT NULL, 
    stock_deducted BOOLEAN NOT NULL, 
    seen_by_admin BOOLEAN NOT NULL, 
    source VARCHAR(10) NOT NULL, 
    financial_year VARCHAR(9) NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    confirmed_at TIMESTAMP WITH TIME ZONE, 
    delivered_at TIMESTAMP WITH TIME ZONE, 
    PRIMARY KEY (id), 
    CONSTRAINT ck_order_qty_pos CHECK (quantity > 0), 
    FOREIGN KEY(customer_id) REFERENCES customers (id), 
    FOREIGN KEY(product_id) REFERENCES products (id)
);

CREATE INDEX ix_orders_created_at ON orders (created_at);

CREATE INDEX ix_orders_customer_id ON orders (customer_id);

CREATE INDEX ix_orders_financial_year ON orders (financial_year);

CREATE INDEX ix_orders_product_id ON orders (product_id);

CREATE UNIQUE INDEX ix_orders_ref ON orders (ref);

CREATE INDEX ix_orders_status ON orders (status);

CREATE TABLE order_events (
    id SERIAL NOT NULL, 
    order_id INTEGER NOT NULL, 
    from_status VARCHAR(20), 
    to_status VARCHAR(20) NOT NULL, 
    remark TEXT, 
    admin_username VARCHAR(64) NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(order_id) REFERENCES orders (id)
);

CREATE INDEX ix_order_events_order_id ON order_events (order_id);

CREATE TABLE payments (
    id SERIAL NOT NULL, 
    customer_id INTEGER NOT NULL, 
    order_id INTEGER, 
    amount NUMERIC(14, 2) NOT NULL, 
    method VARCHAR(30) NOT NULL, 
    paid_on DATE NOT NULL, 
    notes TEXT, 
    financial_year VARCHAR(9) NOT NULL, 
    admin_username VARCHAR(64) NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    voided_at TIMESTAMP WITH TIME ZONE, 
    void_reason TEXT, 
    PRIMARY KEY (id), 
    CONSTRAINT ck_payment_amount_pos CHECK (amount > 0), 
    FOREIGN KEY(customer_id) REFERENCES customers (id), 
    FOREIGN KEY(order_id) REFERENCES orders (id)
);

CREATE INDEX ix_payments_customer_id ON payments (customer_id);

CREATE INDEX ix_payments_financial_year ON payments (financial_year);

CREATE INDEX ix_payments_order_id ON payments (order_id);

CREATE INDEX ix_payments_paid_on ON payments (paid_on);

CREATE TABLE stock_transactions (
    id SERIAL NOT NULL, 
    product_id INTEGER NOT NULL, 
    txn_type VARCHAR(20) NOT NULL, 
    physical_delta INTEGER NOT NULL, 
    reserved_delta INTEGER NOT NULL, 
    physical_after INTEGER NOT NULL, 
    reserved_after INTEGER NOT NULL, 
    order_id INTEGER, 
    admin_username VARCHAR(64) NOT NULL, 
    notes TEXT, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(order_id) REFERENCES orders (id), 
    FOREIGN KEY(product_id) REFERENCES products (id)
);

CREATE INDEX ix_stock_transactions_created_at ON stock_transactions (created_at);

CREATE INDEX ix_stock_transactions_order_id ON stock_transactions (order_id);

CREATE INDEX ix_stock_transactions_product_id ON stock_transactions (product_id);

CREATE INDEX ix_stock_transactions_txn_type ON stock_transactions (txn_type);

INSERT INTO alembic_version (version_num) VALUES ('0001') RETURNING alembic_version.version_num;

COMMIT;


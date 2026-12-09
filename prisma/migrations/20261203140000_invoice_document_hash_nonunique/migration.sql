DROP INDEX `InvoiceDocument_contentHash_key` ON `InvoiceDocument`;
CREATE INDEX `InvoiceDocument_contentHash_idx` ON `InvoiceDocument`(`contentHash`);

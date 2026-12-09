DROP INDEX `Invoice_vendorKey_number_key` ON `Invoice`;
CREATE UNIQUE INDEX `Invoice_vendorKey_number_issuedOn_key` ON `Invoice`(`vendorKey`, `number`, `issuedOn`);

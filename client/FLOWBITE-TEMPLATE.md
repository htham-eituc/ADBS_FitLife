# Flowbite form template

Source: https://github.com/themesberg/flowbite-react-admin-dashboard
Reference commit: ce3afeb2149ad5a91e59c8e98c85e9220224c744
License: MIT; retained in FLOWBITE-LICENSE.

The Product and Stock Receipt dialogs adapt the AddProductModal/EditProductModal in src/pages/e-commerce/products.tsx: two-column form grid, bordered header/footer, rounded-lg controls, primary-blue buttons and the upload area. Original font: Inter, as declared in index.html and tailwind.config.cjs. The existing locally installed Inter files are reused.

Source mapping:

- src/components/shared/FlowbiteForm.tsx: modal structure and form-control classes from the template, using the app's existing Base UI dialog primitive for focus, keyboard and screen-reader behavior.
- src/components/shared/flowbite-form.css: the template's standard Tailwind gray palette and Inter stack scoped to these dialogs, so the existing Shopco overrides do not alter the template's controls. The primary palette in the template maps to Tailwind blue.
- src/pages/manager/catalog/ProductEditor.tsx: product fields and upload slot bound to the existing API. The image URL is kept internally for persistence; there is no manual URL field.
- src/pages/sales/StockReceiptEditor.tsx: branch/staff and editable receipt lines placed in the same template grid.

Only labels/business fields and API wiring are FitLife-specific. Modal viewport limits, validation and preview behavior are retained for usability. No Flowbite runtime, global restyle, navigation change or backend change is introduced.

The user requested black save/confirm buttons instead of the original primary-blue buttons. This is the only intentional color change from the form template.

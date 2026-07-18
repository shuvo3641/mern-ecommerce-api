export const generateProductsHTML = (items, symbol)=>{

    return items?.map((item)=>{

        const name = item?.product?.name || "Product"
        const quantity = item?.quantity || 1
        const price = item?.price || 0;
        const total = item?.priceWithQty || 0;

        return `
            <tr>
                <td style="padding:10px; border-bottom:1px solid #eee;">
                    <div style="font-weight:bold;">${name}</div>
                </td>

                <td align="center" style="padding:10px; border-bottom:1px solid #eee;">
                    ${quantity}
                </td>

                <td align="right" style="padding:10px; border-bottom:1px solid #eee;">
                    ${symbol}${price?.toFixed(2)}
                </td>

                <td align="right" style="padding:10px; border-bottom:1px solid #eee;">
                    <strong>${symbol}${total?.toFixed(2)}</strong>
                </td>
            </tr>
        `;
    }).join('')
}
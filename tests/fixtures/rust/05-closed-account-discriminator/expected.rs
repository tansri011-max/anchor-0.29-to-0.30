use anchor_lang::prelude::*;

pub fn close_handler(data: &mut [u8]) -> Result<()> {
    data[..8].copy_from_slice(&CLOSED_ACCOUNT_DISCRIMINATOR /* TODO(anchor-0.30): CLOSED_ACCOUNT_DISCRIMINATOR was removed; use anchor_lang::__private::CLOSED_ACCOUNT_DISCRIMINATOR or remove. */);
    Ok(())
}

pub fn is_closed(data: &[u8]) -> bool {
    data[..8] == CLOSED_ACCOUNT_DISCRIMINATOR /* TODO(anchor-0.30): CLOSED_ACCOUNT_DISCRIMINATOR was removed; use anchor_lang::__private::CLOSED_ACCOUNT_DISCRIMINATOR or remove. */
}

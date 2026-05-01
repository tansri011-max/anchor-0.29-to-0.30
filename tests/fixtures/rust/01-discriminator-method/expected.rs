use anchor_lang::prelude::*;

fn check_account(data: &[u8]) -> bool {
    data[..8] == MyAccount::DISCRIMINATOR
}

fn compare_discriminators() {
    let disc_a = AccountA::DISCRIMINATOR;
    let disc_b = AccountB::DISCRIMINATOR;
    assert_eq!(disc_a, disc_b);
}

use anchor_lang::prelude::*;

fn check_account(data: &[u8]) -> bool {
    data[..8] == MyAccount::discriminator()
}

fn compare_discriminators() {
    let disc_a = AccountA::discriminator();
    let disc_b = AccountB::discriminator();
    assert_eq!(disc_a, disc_b);
}

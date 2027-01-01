import type { HexclaveConfig } from "@hexclave/tanstack-start";

export const config: HexclaveConfig = {
  "auth": {
    "allowSignUp": false,
    "oauth": {
      "providers": {
        "github": {
          "type": "github",
          "allowSignIn": true,
          "allowConnectedAccounts": true
        },
        "google": {
          "type": "google",
          "allowSignIn": true,
          "allowConnectedAccounts": true
        }
      }
    },
    "otp": {
      "allowSignIn": false
    },
    "passkey": {
      "allowSignIn": false
    },
    "password": {
      "allowSignIn": true
    }
  },
  "rbac": {
    "permissions": {
      "team_admin": {
        "scope": "team",
        "description": "Default permission for team admins",
        "containedPermissionIds": {
          "$delete_team": true,
          "$update_team": true,
          "$read_members": true,
          "$invite_members": true,
          "$remove_members": true,
          "$manage_api_keys": true
        }
      },
      "team_member": {
        "scope": "team",
        "description": "Default permission for team members",
        "containedPermissionIds": {
          "$read_members": true,
          "$invite_members": true
        }
      }
    },
    "defaultPermissions": {
      "teamMember": {
        "team_member": true
      },
      "teamCreator": {
        "team_admin": true
      }
    }
  },
  "apps": {
    "installed": {
      "emails": {
        "enabled": true
      },
      "authentication": {
        "enabled": true
      }
    }
  }
};

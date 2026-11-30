<?php
namespace Duplika\LiquidWeb;
use WHMCS\Database\Capsule;

final class ClientFirewall
{
    public static function owner(int $id): bool
    {
        $user = (new \WHMCS\Authentication\CurrentUser())->user();
        return $user && Capsule::table('tblusers_clients')->where('auth_user_id', $user->id)
            ->where('client_id', $id)->where('owner', 1)->exists();
    }

    public static function revision(array $params, string $uid, array $config): string
    {
        return hash('sha256', json_encode([State::binding($params, $uid), $config], JSON_THROW_ON_ERROR));
    }

    public static function save(array $params, string $uid, Api $api, array $post): void
    {
        if (!self::owner((int)$params['userid']) || !is_string($post['token'] ?? null)
            || !hash_equals(generate_token('plain'), $post['token']) || ($post['lw_confirm'] ?? '') !== '1') {
            throw new \DomainException('fwPermission');
        }
        State::locked($params, $uid, function ($binding, $remote) use ($params, $uid, $api, $post) {
            $active = Capsule::table('tblhosting')->where('id', $binding['service'])->where('userid', $binding['owner'])
                ->where('packageid', $binding['product'])->where('server', $binding['server'])->where('domainstatus', 'Active')->exists();
            $mapped = Capsule::table('tblcustomfieldsvalues as v')->join('tblcustomfields as f', 'v.fieldid', '=', 'f.id')
                ->join('tblhosting as h', 'h.id', '=', 'v.relid')->whereColumn('f.relid','h.packageid')
                ->where('f.type','product')->where('f.fieldname','LiquidWeb UID')->where('v.value',$uid)
                ->whereIn('h.domainstatus',['Active','Suspended','Pending'])->distinct()->count('h.id');
            $row = State::get($binding['service']);
            if (!$active || $mapped !== 1 || liquidweb_assetId($params) !== $uid
                || ($row && (($row->binding !== json_encode($binding)) || (json_decode($row->snapshot,true)['phase'] ?? '') !== 'restored'))
                || (Capsule::schema()->hasTable(State::TABLE) && Capsule::table(State::TABLE)->where('remote_key',$remote)->where('service_id','<>',$binding['service'])->exists())) {
                throw new \DomainException('fwPermission');
            }
            $read = fn() => Firewall::configuration($api->call('network/firewall/details', ['uniq_id'=>$uid]));
            $old = $read();
            if (!is_string($post['lw_revision'] ?? null) || !hash_equals(self::revision($params,$uid,$old), $post['lw_revision'])) {
                throw new \DomainException('fwStale');
            }
            try {
                $raw = $post['lw_config'] ?? null;
                if (!is_string($raw) || strlen($raw)>48000) { throw new \RuntimeException(); }
                $data = json_decode($raw,true,16,JSON_THROW_ON_ERROR);
                if (!is_array($data)) { throw new \RuntimeException(); }
                $next = Firewall::configuration(['system'=>'liquidweb'] + $data);
                if ($next['type']==='advanced' && !$next['rules']) { throw new \RuntimeException(); }
            } catch (\Throwable $e) { throw new \DomainException('fwInvalid'); }
            if ($next['type']==='basic') {
                $options = $api->call('network/firewall/getbasicoptions',['uniq_id'=>$uid])['options'] ?? null;
                if (!is_array($options) || !$next['allow'] || array_diff($next['allow'],$options)) { throw new \DomainException('fwInvalid'); }
            }
            if ($old === $next) { return; }
            $result = $api->updateFirewall(['uniq_id'=>$uid] + $next);
            if (($result['modified'] ?? null) !== $uid || $read() !== $next) { throw new \RuntimeException(); }
            logActivity('Cloud Firewall updated from client area, service #'.$binding['service'], $binding['owner']);
        });
    }
}

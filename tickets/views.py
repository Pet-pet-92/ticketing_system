import re
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAuthenticated, BasePermission, SAFE_METHODS
from django.contrib.auth.models import User, Group, Permission
from rest_framework_simplejwt.tokens import RefreshToken
from django.utils import timezone
from django.db.models import Count, Q, Avg
from datetime import timedelta, datetime
from .models import (
    Ticket, TicketComment, TicketCategory, TicketType,
    Department, PriorityRule, SLA, TicketAttachment,
    UserProfile # <-- Added UserProfile import
)
from .serializers import (
    TicketSerializer, TicketCommentSerializer,
    TicketCategorySerializer, TicketTypeSerializer,
    DepartmentSerializer, PriorityRuleSerializer,
    SLASerializer,
    PermissionSerializer,
    UserSerializer, UserCreateSerializer,
    GroupSerializer, GroupCreateSerializer,
)

# ============================================
# CUSTOM PERMISSIONS
# ============================================
class IsAdminOrReadOnly(BasePermission):
    """
    Agents can only view (GET) these rules.
    Only Admins can create, edit, or delete.
    """
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return request.user.is_superuser or request.user.groups.filter(name='Admin').exists()

class IsAdminOnly(BasePermission):
    """
    Only Admins can access this view entirely.
    """
    def has_permission(self, request, view):
        return request.user.is_superuser or request.user.groups.filter(name='Admin').exists()


# ============================================
# REGISTER VIEW (SECURED + DEPARTMENT)
# ============================================
class RegisterView(APIView):
    permission_classes = [AllowAny]

    def validate_password(self, password):
        errors = []
        if len(password) < 8:
            errors.append("Password must be at least 8 characters long")
        if not re.search(r'[A-Z]', password):
            errors.append("Password must contain at least one uppercase letter")
        if not re.search(r'[a-z]', password):
            errors.append("Password must contain at least one lowercase letter")
        if not re.search(r'[0-9]', password):
            errors.append("Password must contain at least one number")
        if not re.search(r'[!@#$%^&*(),.?":{}|<>]', password):
            errors.append("Password must contain at least one special character (!@#$%^&* etc.)")
        return errors

    def post(self, request):
        username = request.data.get('username')
        email = request.data.get('email')
        password = request.data.get('password')
        confirm_password = request.data.get('confirm_password')
        department_id = request.data.get('department') # <-- NEW: Get department
        
        role = 'User'

        if not username or not email or not password:
            return Response({'error': 'Username, email, and password are required'}, status=status.HTTP_400_BAD_REQUEST)

        if password != confirm_password:
            return Response({'error': 'Passwords do not match'}, status=status.HTTP_400_BAD_REQUEST)

        password_errors = self.validate_password(password)
        if password_errors:
            return Response({'error': password_errors}, status=status.HTTP_400_BAD_REQUEST)

        if User.objects.filter(username=username).exists():
            return Response({'error': 'Username already exists'}, status=status.HTTP_400_BAD_REQUEST)

        if User.objects.filter(email=email).exists():
            return Response({'error': 'Email already exists'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            is_staff=False,
            is_superuser=False
        )

        group, _ = Group.objects.get_or_create(name='User')
        user.groups.add(group)

        # <-- NEW: Create UserProfile and attach department
        department = Department.objects.filter(id=department_id).first()
        UserProfile.objects.create(user=user, department=department)

        refresh = RefreshToken.for_user(user)

        return Response({
            'success': True,
            'message': 'User registered successfully',
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'user': {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'role': 'User',
                'is_staff': user.is_staff,
                'department': department.name if department else None,
            }
        }, status=status.HTTP_201_CREATED)


# ============================================
# TICKET VIEWSET
# ============================================
class TicketViewSet(viewsets.ModelViewSet):
    queryset = Ticket.objects.all()
    serializer_class = TicketSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser or user.groups.filter(name='Admin').exists():
            return Ticket.objects.all().order_by('-created_at')
        
        if user.groups.filter(name='Support_Agent').exists() or user.is_staff:
            return Ticket.objects.filter(
                assigned_to=user
            ).order_by('-created_at')
        
        return Ticket.objects.filter(created_by=user).order_by('-created_at')

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=['post'])
    def update_priority(self, request, pk=None):
        ticket = self.get_object()
        new_priority = request.data.get('priority')
        
        if new_priority not in dict(Ticket.PRIORITY_CHOICES):
            return Response({'error': 'Invalid priority'}, status=status.HTTP_400_BAD_REQUEST)
        
        ticket.priority = new_priority
        ticket.apply_sla() 
        ticket.save()
        
        return Response(self.get_serializer(ticket).data)

    @action(detail=True, methods=['post'])
    def add_comment(self, request, pk=None):
        ticket = self.get_object()
        comment_text = request.data.get('comment', '')
        files = request.FILES.getlist('attachments')

        if not comment_text.strip() and len(files) == 0:
            return Response({'error': 'You must provide text or an attachment'}, status=status.HTTP_400_BAD_REQUEST)
        
        comment = TicketComment.objects.create(
            ticket=ticket,
            user=request.user,
            comment=comment_text or " "
        )

        is_agent = request.user.is_staff or request.user.groups.filter(name='Support_Agent').exists()
        if is_agent and not ticket.first_response_at:
            ticket.first_response_at = timezone.now()
            ticket.save(update_fields=['first_response_at'])
        
        for file_obj in files:
            if file_obj.size > 10 * 1024 * 1024:
                continue
            TicketAttachment.objects.create(
                ticket=ticket,
                comment=comment,
                file=file_obj,
                filename=file_obj.name,
                file_size=file_obj.size,
                file_type=file_obj.content_type,
                uploaded_by=request.user
            )
        
        serializer = TicketCommentSerializer(comment)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def update_status(self, request, pk=None):
        ticket = self.get_object()
        new_status = request.data.get('status')
        if new_status not in dict(Ticket.STATUS_CHOICES):
            return Response({'error': 'Invalid status'}, status=status.HTTP_400_BAD_REQUEST)
        ticket.status = new_status
        if new_status == 'resolved':
            ticket.resolved_at = timezone.now()
        ticket.save()
        serializer = self.get_serializer(ticket)
        return Response(serializer.data)

    @action(detail=True, methods=['get'])
    def comments(self, request, pk=None):
        ticket = self.get_object()
        comments = ticket.comments.all().order_by('created_at')
        serializer = TicketCommentSerializer(comments, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def stats(self, request):
        user = request.user
        tickets = Ticket.objects.all()
        
        if user.is_superuser or user.groups.filter(name='Admin').exists():
            pass  
        elif user.groups.filter(name='Support_Agent').exists() or user.is_staff:
            tickets = tickets.filter(assigned_to=user)
        else:
            tickets = tickets.filter(created_by=user)
        
        return Response({
            'total': tickets.count(),
            'open': tickets.filter(status='open').count(),
            'in_progress': tickets.filter(status='in_progress').count(),
            'resolved': tickets.filter(status='resolved').count(),
            'closed': tickets.filter(status='closed').count(),
        })

    @action(detail=False, methods=['get'])
    def agent_report(self, request):
        user = request.user
        if not (user.is_staff or user.groups.filter(name='Support_Agent').exists()):
            return Response({'error': 'Only agents can access this report'}, status=status.HTTP_403_FORBIDDEN)
        
        tickets = Ticket.objects.filter(
            assigned_to=user, 
            status__in=['resolved', 'closed']
        ).order_by('-resolved_at')
        
        serializer = self.get_serializer(tickets, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def reassign(self, request, pk=None):
        ticket = self.get_object()
        new_agent_id = request.data.get('assigned_to')
        
        if not (request.user.is_superuser or request.user.groups.filter(name='Admin').exists()):
            return Response({'error': 'Only admins can reassign tickets'}, status=status.HTTP_403_FORBIDDEN)
        
        if not new_agent_id:
            return Response({'error': 'Please select an agent to assign'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            new_agent = User.objects.get(id=new_agent_id)
        except User.DoesNotExist:
            return Response({'error': 'Agent not found'}, status=status.HTTP_404_NOT_FOUND)
        
        if not (new_agent.groups.filter(name='Support_Agent').exists() or new_agent.is_staff):
            return Response({'error': 'Selected user is not an agent'}, status=status.HTTP_400_BAD_REQUEST)
        
        old_agent = ticket.assigned_to
        ticket.assigned_to = new_agent
        ticket.save()
        
        return Response({
            'success': True,
            'message': f'Ticket reassigned from {old_agent.username if old_agent else "Unassigned"} to {new_agent.username}',
            'assigned_to': new_agent.username,
        })

    @action(detail=False, methods=['get'])
    def available_agents(self, request):
        if not (request.user.is_superuser or request.user.groups.filter(name='Admin').exists()):
            return Response({'error': 'Only admins can view available agents'}, status=status.HTTP_403_FORBIDDEN)
        
        agents = User.objects.filter(groups__name='Support_Agent').values('id', 'username', 'email')
        return Response(list(agents))

    @action(detail=False, methods=['get'])
    def filtered(self, request):
        user = request.user
        
        if user.is_superuser or user.groups.filter(name='Admin').exists():
            tickets = Ticket.objects.all()
        elif user.groups.filter(name='Support_Agent').exists() or user.is_staff:
            tickets = Ticket.objects.filter(assigned_to=user)
        else:
            tickets = Ticket.objects.filter(created_by=user)
        
        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')
        if start_date:
            try:
                start = datetime.strptime(start_date, '%Y-%m-%d')
                tickets = tickets.filter(created_at__date__gte=start)
            except ValueError:
                pass
        if end_date:
            try:
                end = datetime.strptime(end_date, '%Y-%m-%d')
                tickets = tickets.filter(created_at__date__lte=end)
            except ValueError:
                pass
        
        status_param = request.query_params.get('status')
        if status_param:
            tickets = tickets.filter(status=status_param)
        
        priority = request.query_params.get('priority')
        if priority:
            tickets = tickets.filter(priority=priority)
        
        assigned_to = request.query_params.get('assigned_to')
        if assigned_to and (user.is_superuser or user.groups.filter(name='Admin').exists()):
            tickets = tickets.filter(assigned_to__id=assigned_to)
        
        search = request.query_params.get('search')
        if search:
            tickets = tickets.filter(Q(title__icontains=search) | Q(ticket_number__icontains=search))
        
        limit = int(request.query_params.get('limit', 20))
        tickets = tickets.order_by('-created_at')[:limit]
        
        serializer = self.get_serializer(tickets, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def filter_options(self, request):
        user = request.user
        
        agents = []
        if user.is_superuser or user.groups.filter(name='Admin').exists():
            agents = list(User.objects.filter(groups__name='Support_Agent').values('id', 'username'))
        else:
            agents = [{'id': user.id, 'username': user.username}]
        
        return Response({
            'statuses': [
                {'value': 'open', 'label': 'Open'},
                {'value': 'in_progress', 'label': 'In Progress'},
                {'value': 'resolved', 'label': 'Resolved'},
                {'value': 'closed', 'label': 'Closed'},
            ],
            'priorities': [
                {'value': 'low', 'label': 'Low'},
                {'value': 'medium', 'label': 'Medium'},
                {'value': 'high', 'label': 'High'},
                {'value': 'critical', 'label': 'Critical'},
            ],
            'agents': agents,
        })


# ============================================
# ANALYTICS VIEW (Admin Only)
# ============================================
class AnalyticsView(APIView):
    permission_classes = [IsAuthenticated, IsAdminOnly]

    def get(self, request):
        days = int(request.query_params.get('days', 30))
        start_date = timezone.now() - timedelta(days=days)
        
        tickets = Ticket.objects.filter(created_at__gte=start_date)
        
        total_tickets = tickets.count()
        open_tickets = tickets.filter(status__in=['open', 'in_progress']).count()
        resolved_tickets = tickets.filter(status='resolved').count()
        
        priority_data = []
        for priority in ['critical', 'high', 'medium', 'low']:
            count = tickets.filter(priority=priority).count()
            priority_data.append(count)
        
        status_data = [
            tickets.filter(status='open').count(),
            tickets.filter(status='in_progress').count(),
            tickets.filter(status='resolved').count(),
            tickets.filter(status='closed').count(),
        ]
        
        categories = TicketCategory.objects.filter(is_active=True)
        category_labels = []
        category_data = []
        for category in categories:
            count = tickets.filter(category=category).count()
            if count > 0:
                category_labels.append(category.name)
                category_data.append(count)
        
        trend_labels = []
        trend_data = []
        trend_resolved = []
        for i in range(days, 0, -1):
            date = timezone.now() - timedelta(days=i)
            day_start = timezone.make_aware(datetime.combine(date.date(), datetime.min.time()))
            day_end = timezone.make_aware(datetime.combine(date.date(), datetime.max.time()))
            trend_labels.append(date.strftime('%b %d'))
            trend_data.append(Ticket.objects.filter(created_at__range=[day_start, day_end]).count())
            trend_resolved.append(Ticket.objects.filter(resolved_at__range=[day_start, day_end]).count())
        
        total_resolved = Ticket.objects.filter(status='resolved').count()
        met_sla = Ticket.objects.filter(status='resolved', sla_response_breached=False, sla_resolution_breached=False).count()
        sla_compliance = round((met_sla / total_resolved * 100), 2) if total_resolved > 0 else 100
        
        return Response({
            'total_tickets': total_tickets,
            'open_tickets': open_tickets,
            'resolved_tickets': resolved_tickets,
            'priority_data': priority_data,
            'status_data': status_data,
            'category_labels': category_labels,
            'category_data': category_data,
            'trend_labels': trend_labels,
            'trend_data': trend_data,
            'trend_resolved': trend_resolved,
            'sla_met': met_sla,
            'sla_breached': total_resolved - met_sla,
            'sla_compliance': sla_compliance,
        })


# ============================================
# MANAGEMENT VIEWSETS (Admin-Only Edit)
# ============================================
class TicketCategoryViewSet(viewsets.ModelViewSet):
    queryset = TicketCategory.objects.all()
    serializer_class = TicketCategorySerializer
    permission_classes = [IsAuthenticated, IsAdminOrReadOnly]


class TicketTypeViewSet(viewsets.ModelViewSet):
    queryset = TicketType.objects.all()
    serializer_class = TicketTypeSerializer
    permission_classes = [IsAuthenticated, IsAdminOrReadOnly]


class DepartmentViewSet(viewsets.ModelViewSet):
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer
    # Allowing AllowAny for GET so the registration page can fetch them without logging in
    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [AllowAny()]
        return [IsAuthenticated(), IsAdminOrReadOnly()]


class PriorityRuleViewSet(viewsets.ModelViewSet):
    queryset = PriorityRule.objects.all()
    serializer_class = PriorityRuleSerializer
    permission_classes = [IsAuthenticated, IsAdminOrReadOnly]

    def get_queryset(self):
        return PriorityRule.objects.all().order_by('order')


class SLAViewSet(viewsets.ModelViewSet):
    queryset = SLA.objects.all()
    serializer_class = SLASerializer
    permission_classes = [IsAuthenticated, IsAdminOrReadOnly]

    def get_queryset(self):
        return SLA.objects.all().order_by('priority')


# ============================================
# USER VIEWS (SECURED)
# ============================================
class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all().order_by('-date_joined')
    permission_classes = [permissions.IsAuthenticated]
    
    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return UserCreateSerializer
        return UserSerializer
    
    def get_queryset(self):
        user = self.request.user
        # ✅ FIX: Admins (not just superusers) can view the user list
        if user.is_superuser or user.groups.filter(name='Admin').exists():
            return User.objects.all().order_by('-date_joined')
        return User.objects.filter(id=user.id)
    
    def perform_create(self, serializer):
        serializer.save()
    
    def perform_update(self, serializer):
        serializer.save()
    
    @action(detail=True, methods=['post'])
    def set_password(self, request, pk=None):
        if not (request.user.is_superuser or request.user.groups.filter(name='Admin').exists()):
            return Response({'error': 'Only admins can change passwords'}, status=status.HTTP_403_FORBIDDEN)
            
        user = self.get_object()
        password = request.data.get('password')
        if not password:
            return Response({'error': 'Password is required'}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(password)
        user.save()
        return Response({'message': 'Password updated successfully'})
    
    @action(detail=True, methods=['post'])
    def set_role(self, request, pk=None):
        # ✅ FIX: Explicit security check to prevent privilege escalation
        if not (request.user.is_superuser or request.user.groups.filter(name='Admin').exists()):
            return Response({'error': 'Only admins can change roles'}, status=status.HTTP_403_FORBIDDEN)

        user = self.get_object()
        role = request.data.get('role')
        
        if role not in ['Admin', 'Support_Agent', 'User']:
            return Response({'error': 'Invalid role. Must be Admin, Support_Agent, or User'}, status=status.HTTP_400_BAD_REQUEST)
        
        user.groups.clear()
        
        if role == 'Admin':
            user.is_superuser = True
            user.is_staff = True
            group, _ = Group.objects.get_or_create(name='Admin')
            user.groups.add(group)
        elif role == 'Support_Agent':
            user.is_superuser = False
            user.is_staff = True
            group, _ = Group.objects.get_or_create(name='Support_Agent')
            user.groups.add(group)
        else:
            user.is_superuser = False
            user.is_staff = False
            group, _ = Group.objects.get_or_create(name='User')
            user.groups.add(group)
        
        user.save()
        
        return Response({
            'message': f'Role updated to {role}',
            'role': role,
            'is_staff': user.is_staff,
            'is_superuser': user.is_superuser,
        })
    
    @action(detail=False, methods=['get'])
    def roles(self, request):
        roles = ['Admin', 'Support_Agent', 'User']
        return Response(roles)


# ============================================
# ROLE (GROUP) VIEWS
# ============================================
class GroupViewSet(viewsets.ModelViewSet):
    queryset = Group.objects.all()
    permission_classes = [permissions.IsAuthenticated]
    
    def get_serializer_class(self):
        if self.action in ['create', 'update']:
            return GroupCreateSerializer
        return GroupSerializer
    
    def get_queryset(self):
        if self.request.user.is_superuser:
            return Group.objects.all()
        return Group.objects.none()


# ============================================
# PERMISSION VIEWS
# ============================================
class PermissionViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Permission.objects.all()
    serializer_class = PermissionSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_queryset(self):
        if self.request.user.is_superuser:
            return Permission.objects.all().order_by('content_type__app_label', 'codename')
        return Permission.objects.none()


# ============================================
# REPORT VIEWS (Admin Only)
# ============================================
class DailyReportView(APIView):
    permission_classes = [IsAuthenticated, IsAdminOnly]

    def get(self, request):
        date_str = request.query_params.get('date')
        if date_str:
            try:
                report_date = datetime.strptime(date_str, '%Y-%m-%d').date()
            except ValueError:
                return Response({'error': 'Invalid date format. Use YYYY-MM-DD'}, status=400)
        else:
            report_date = timezone.now().date()

        start_of_day = timezone.make_aware(datetime.combine(report_date, datetime.min.time()))
        end_of_day = timezone.make_aware(datetime.combine(report_date, datetime.max.time()))

        new_tickets = Ticket.objects.filter(created_at__range=[start_of_day, end_of_day])
        resolved_tickets = Ticket.objects.filter(status='resolved', resolved_at__range=[start_of_day, end_of_day])
        open_by_priority = Ticket.objects.filter(status__in=['open', 'in_progress']).values('priority').annotate(count=Count('id'))
        
        total_resolved = Ticket.objects.filter(status='resolved').count()
        met_sla = Ticket.objects.filter(status='resolved', sla_response_breached=False, sla_resolution_breached=False).count()
        sla_compliance = round((met_sla / total_resolved * 100), 2) if total_resolved > 0 else 100
        
        top_categories = Ticket.objects.filter(created_at__range=[start_of_day, end_of_day]).values('category__name').annotate(count=Count('id')).order_by('-count')[:5]

        return Response({
            'date': report_date.strftime('%Y-%m-%d'),
            'new_tickets': new_tickets.count(),
            'resolved_tickets': resolved_tickets.count(),
            'open_by_priority': list(open_by_priority),
            'sla_compliance': sla_compliance,
            'top_categories': list(top_categories),
        })


class WeeklyReportView(APIView):
    permission_classes = [IsAuthenticated, IsAdminOnly]

    def get(self, request):
        week_ago = timezone.now() - timedelta(days=7)
        tickets_this_week = Ticket.objects.filter(created_at__gte=week_ago)
        
        agents = User.objects.filter(groups__name='Support_Agent')
        agent_performance = []
        
        for agent in agents:
            resolved = Ticket.objects.filter(assigned_to=agent, status='resolved', resolved_at__gte=week_ago).count()
            assigned = Ticket.objects.filter(assigned_to=agent, created_at__gte=week_ago).count()
            
            resolved_tickets = Ticket.objects.filter(assigned_to=agent, status='resolved', resolved_at__gte=week_ago)
            total_seconds = 0
            ticket_count = resolved_tickets.count()
            avg_time = None
            
            for ticket in resolved_tickets:
                if ticket.created_at and ticket.resolved_at:
                    delta = ticket.resolved_at - ticket.created_at
                    total_seconds += delta.total_seconds()
            
            if ticket_count > 0:
                avg_seconds = total_seconds / ticket_count
                if avg_seconds > 0:
                    hours = int(avg_seconds // 3600)
                    minutes = int((avg_seconds % 3600) // 60)
                    avg_time = f"{hours}h {minutes}m" if hours > 0 else f"{minutes}m"
            
            total_tickets = Ticket.objects.filter(assigned_to=agent, status='resolved', resolved_at__gte=week_ago).count()
            met_sla = Ticket.objects.filter(assigned_to=agent, status='resolved', resolved_at__gte=week_ago, sla_response_breached=False, sla_resolution_breached=False).count()
            sla_score = (met_sla / total_tickets * 100) if total_tickets > 0 else 0
            
            agent_performance.append({
                'agent': agent.username,
                'resolved': resolved,
                'assigned': assigned,
                'avg_resolution_time': avg_time,
                'sla_compliance': round(sla_score, 2),
                'tickets_handled': total_tickets,
            })
        
        top_categories = list(Ticket.objects.filter(created_at__gte=week_ago).values('category__name').annotate(count=Count('id')).order_by('-count')[:5])
        
        total_resolved = Ticket.objects.filter(status='resolved').count()
        met_sla = Ticket.objects.filter(status='resolved', sla_response_breached=False, sla_resolution_breached=False).count()
        sla_compliance = round((met_sla / total_resolved * 100), 2) if total_resolved > 0 else 100

        return Response({
            'week_start': week_ago.date().strftime('%Y-%m-%d'),
            'week_end': timezone.now().date().strftime('%Y-%m-%d'),
            'total_created': tickets_this_week.count(),
            'total_resolved': Ticket.objects.filter(status='resolved', resolved_at__gte=week_ago).count(),
            'agent_performance': agent_performance,
            'top_categories': top_categories,
            'sla_compliance': sla_compliance,
        })


class SLAReportView(APIView):
    permission_classes = [IsAuthenticated, IsAdminOnly]

    def get(self, request):
        total_tickets = Ticket.objects.filter(status__in=['resolved', 'closed']).count()
        
        if total_tickets == 0:
            return Response({'total': 0, 'met': 0, 'breached': 0, 'compliance': 100, 'by_priority': []})
        
        met_sla = Ticket.objects.filter(status__in=['resolved', 'closed'], sla_response_breached=False, sla_resolution_breached=False).count()
        breached = total_tickets - met_sla
        compliance = round((met_sla / total_tickets) * 100, 2)
        
        by_priority = []
        for priority in ['critical', 'high', 'medium', 'low']:
            total = Ticket.objects.filter(status__in=['resolved', 'closed'], priority=priority).count()
            met = Ticket.objects.filter(status__in=['resolved', 'closed'], priority=priority, sla_response_breached=False, sla_resolution_breached=False).count()
            
            if total > 0:
                by_priority.append({
                    'priority': priority,
                    'total': total,
                    'met': met,
                    'breached': total - met,
                    'compliance': round((met / total) * 100, 2)
                })
        
        return Response({
            'total': total_tickets,
            'met': met_sla,
            'breached': breached,
            'compliance': compliance,
            'by_priority': by_priority,
        })


class WorkloadReportView(APIView):
    permission_classes = [IsAuthenticated, IsAdminOnly]

    def get(self, request):
        agents = User.objects.filter(groups__name='Support_Agent')
        workload_data = []
        
        for agent in agents:
            open_tickets = Ticket.objects.filter(assigned_to=agent, status__in=['open', 'in_progress']).count()
            in_progress = Ticket.objects.filter(assigned_to=agent, status='in_progress').count()
            resolved_today = Ticket.objects.filter(assigned_to=agent, status='resolved', resolved_at__date=timezone.now().date()).count()
            breached = Ticket.objects.filter(assigned_to=agent, status__in=['open', 'in_progress'], sla_status='breached').count()
            
            status = 'unknown'
            if hasattr(agent, 'availability'):
                status = agent.availability.status
            
            workload_data.append({
                'agent': agent.username,
                'open_tickets': open_tickets,
                'in_progress': in_progress,
                'resolved_today': resolved_today,
                'sla_breaches': breached,
                'status': status,
            })
        
        return Response({
            'generated_at': timezone.now().isoformat(),
            'total_agents': len(workload_data),
            'total_open_tickets': sum(w['open_tickets'] for w in workload_data),
            'workload_summary': workload_data,
        })


class DepartmentReportView(APIView):
    permission_classes = [IsAuthenticated, IsAdminOnly]

    def get(self, request):
        departments = Department.objects.filter(is_active=True)
        report_data = []

        for dept in departments:
            tickets = Ticket.objects.filter(department=dept)
            report_data.append({
                'name': dept.name,
                'total': tickets.count(),
                'open': tickets.filter(status='open').count(),
                'in_progress': tickets.filter(status='in_progress').count(),
                'resolved': tickets.filter(status='resolved').count(),
                'closed': tickets.filter(status='closed').count(),
            })

        uncategorized = Ticket.objects.filter(department__isnull=True)
        if uncategorized.exists():
            report_data.append({
                'name': 'Uncategorized',
                'total': uncategorized.count(),
                'open': uncategorized.filter(status='open').count(),
                'in_progress': uncategorized.filter(status='in_progress').count(),
                'resolved': uncategorized.filter(status='resolved').count(),
                'closed': uncategorized.filter(status='closed').count(),
            })

        return Response({'departments': report_data})